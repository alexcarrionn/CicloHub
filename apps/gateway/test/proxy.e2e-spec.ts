import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { HttpStatus, INestApplication, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { ALGORITMO_TOKEN, AUDIENCIA_TOKEN, EMISOR_TOKEN } from '@app/contratos';
import { ACTIVACIONES_FALLIDAS_POR_VENTANA } from '../src/seguridad/limite-activacion-cuentas.middleware';
import { INTENTOS_POR_VENTANA } from '../src/seguridad/limite-inicio-sesion.middleware';
import { SOLICITUDES_POR_VENTANA } from '../src/seguridad/limite-solicitudes-alta.middleware';
import { ClienteRedisPort } from '../src/cache/cliente-redis.port';
import { GatewayModule } from '../src/gateway.module';
import { ClienteRedisDePrueba } from './cliente-redis-de-prueba';

const SECRETO = 'secreto-solo-para-las-pruebas-de-la-pasarela';
type Responder = (req: IncomingMessage, res: ServerResponse) => void;

/** Lo que responde el microservicio de siempre: un 401. */
const responderNoAutenticado: Responder = (_req, res) => {
  res.writeHead(HttpStatus.UNAUTHORIZED, {
    'Content-Type': 'application/json',
  });
  res.end('{"codigo":"CREDENCIALES_NO_VALIDAS"}');
};

const ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';

/**
 * Alta y consulta como las de un microservicio. El Location se monta igual que
 * en los controladores: con la ruta que recibe el servicio, sin /api/v1.
 */
function responderComoServicio(ruta: string, location?: string): Responder {
  return (req, res) => {
    if (req.method === 'POST') {
      res.writeHead(HttpStatus.CREATED, {
        Location: location ?? `http://${req.headers.host}${ruta}/${ID}`,
      });
      res.end();
      return;
    }
    res.writeHead(HttpStatus.OK, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ id: ID }));
  };
}

/** Token como los que emite `usuarios`. */
function firmar(expiresIn = 60): string {
  return new JwtService().sign(
    { sub: '3b241101-e2bb-4255-8caf-4136c566a962', rol: 'ADMIN' },
    {
      secret: SECRETO,
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn,
    },
  );
}

/** Lo que le ha llegado al microservicio. */
interface PeticionRecibida {
  metodo?: string;
  url?: string;
  autorizacion?: string;
  cuerpo: string;
}

describe('Pasarela: proxy inverso (pruebas backend)', () => {
  let app: INestApplication<App>;
  let servicio: Server;
  let recibidas: PeticionRecibida[];
  let responder: Responder;

  beforeEach(async () => {
    recibidas = [];
    process.env.JWT_SECRET = SECRETO;
    // Hace de microservicio: apunta lo que recibe y responde lo que diga `responder`.
    servicio = createServer((req, res) => {
      let cuerpo = '';
      req.on('data', (trozo: Buffer) => {
        cuerpo += trozo.toString();
      });
      req.on('end', () => {
        recibidas.push({
          metodo: req.method,
          url: req.url,
          autorizacion: req.headers.authorization,
          cuerpo,
        });
        responder(req, res);
      });
    });
    await new Promise<void>((resolve) => {
      servicio.listen(0, resolve);
    });
    const { port } = servicio.address() as AddressInfo;
    process.env.USUARIOS_URL = `http://localhost:${port}`;
    // La misma máquina con otra ruta, para distinguir a qué servicio se reenvía
    process.env.ESTACIONES_BICI_URL = `http://localhost:${port}/estaciones-bici`;
    process.env.PRESTAMOS_URL = `http://localhost:${port}`;
    process.env.INCIDENCIAS_URL = `http://localhost:${port}/incidencias-ms`;

    const modulo = await Test.createTestingModule({
      imports: [GatewayModule],
    })
      .overrideProvider(ClienteRedisPort)
      .useValue(new ClienteRedisDePrueba())
      .compile();
    // Por defecto, el servicio responde 401, como en el resto de pruebas.
    responder = responderNoAutenticado;
    // Igual que en main.ts: la pasarela no lee el cuerpo.
    app = modulo.createNestApplication({ bodyParser: false });
    await app.init();
  });

  afterEach(async () => {
    delete process.env.USUARIOS_URL;
    delete process.env.ESTACIONES_BICI_URL;
    delete process.env.PRESTAMOS_URL;
    delete process.env.INCIDENCIAS_URL;
    delete process.env.JWT_SECRET;
    await app.close();
    await new Promise((resolve) => {
      servicio.close(resolve);
    });
  });

  it('reenvía la petición a usuarios, sin el prefijo de versión', async () => {
    const credenciales = { email: 'ana@ejemplo.es', contrasena: 'de-prueba' };

    await request(app.getHttpServer())
      .post('/api/v1/sesiones?origen=prueba')
      .set('Authorization', 'Bearer de-prueba')
      .send(credenciales);

    expect(recibidas).toEqual([
      {
        metodo: 'POST',
        url: '/sesiones?origen=prueba',
        autorizacion: 'Bearer de-prueba',
        cuerpo: JSON.stringify(credenciales),
      },
    ]);
  });

  it('devuelve la respuesta del microservicio tal cual, y sin Location si no la trae', () =>
    request(app.getHttpServer())
      .post('/api/v1/sesiones')
      .send({})
      .expect(HttpStatus.UNAUTHORIZED)
      .expect('Content-Type', /json/)
      .expect({ codigo: 'CREDENCIALES_NO_VALIDAS' })
      .expect((respuesta) => {
        expect(respuesta.headers.location).toBeUndefined();
      }));

  it.each([
    ['/estaciones', '/estaciones-bici/estaciones'],
    ['/codigos-activacion', '/codigos-activacion'],
  ])(
    'el Location de %s lleva /api/v1 y se puede consultar por la pasarela',
    async (ruta, rutaEnServicio) => {
      responder = responderComoServicio(ruta);
      const autorizacion = `Bearer ${firmar()}`;

      const alta = await request(app.getHttpServer())
        .post(`/api/v1${ruta}`)
        .set('Authorization', autorizacion)
        .send({})
        .expect(HttpStatus.CREATED);
      const rutaLocation = new URL(String(alta.headers.location)).pathname;
      const consulta = await request(app.getHttpServer())
        .get(rutaLocation)
        .set('Authorization', autorizacion);

      expect(rutaLocation).toBe(`/api/v1${ruta}/${ID}`);
      expect(consulta.status).toBe(HttpStatus.OK);
      expect(consulta.body).toEqual({ id: ID });
      // El GET llega de verdad al servicio, no lo responde la pasarela
      expect(recibidas[1]).toMatchObject({
        metodo: 'GET',
        url: `${rutaEnServicio}/${ID}`,
      });
    },
  );

  it('reenvía POST /alquileres y restituye /api/v1 en Location', async () => {
    responder = responderComoServicio('/alquileres');
    const autorizacion = `Bearer ${firmar()}`;
    const cuerpo = { bicicletaId: ID };

    const alta = await request(app.getHttpServer())
      .post('/api/v1/alquileres')
      .set('Authorization', autorizacion)
      .send(cuerpo)
      .expect(HttpStatus.CREATED);
    const rutaLocation = new URL(String(alta.headers.location)).pathname;
    const consulta = await request(app.getHttpServer())
      .get(rutaLocation)
      .set('Authorization', autorizacion)
      .expect(HttpStatus.OK);

    expect(rutaLocation).toBe(`/api/v1/alquileres/${ID}`);
    expect(consulta.body).toEqual({ id: ID });
    expect(recibidas).toEqual([
      {
        metodo: 'POST',
        url: '/alquileres',
        autorizacion,
        cuerpo: JSON.stringify(cuerpo),
      },
      {
        metodo: 'GET',
        url: `/alquileres/${ID}`,
        autorizacion,
        cuerpo: '',
      },
    ]);
  });

  it('no duplica /api/v1 si el Location ya lo lleva', async () => {
    const yaVersionado = `/api/v1/estaciones/${ID}`;
    responder = responderComoServicio('/estaciones', yaVersionado);

    const alta = await request(app.getHttpServer())
      .post('/api/v1/estaciones')
      .set('Authorization', `Bearer ${firmar()}`)
      .send({});

    expect(alta.status).toBe(HttpStatus.CREATED);
    expect(alta.headers.location).toBe(yaVersionado);
  });

  it('reenvía la solicitud de alta a usuarios sin pedir token', async () => {
    const solicitud = { email: 'lucia@ayto-ejemplo.es', plan: 'BASICO' };

    await request(app.getHttpServer())
      .post('/api/v1/solicitudes-alta')
      .send(solicitud);

    expect(recibidas).toEqual([
      {
        metodo: 'POST',
        url: '/solicitudes-alta',
        cuerpo: JSON.stringify(solicitud),
      },
    ]);
  });

  it('reenvía la activación de una cuenta a usuarios sin pedir token', async () => {
    const activacion = { codigo: 'K7MX2QPA', email: 'ana@ejemplo.es' };

    await request(app.getHttpServer()).post('/api/v1/cuentas').send(activacion);

    expect(recibidas).toEqual([
      {
        metodo: 'POST',
        url: '/cuentas',
        cuerpo: JSON.stringify(activacion),
      },
    ]);
  });

  it('reenvía una ruta protegida con su token si es válido', async () => {
    const autorizacion = `Bearer ${firmar()}`;

    await request(app.getHttpServer())
      .get('/api/v1/sesiones')
      .set('Authorization', autorizacion);

    expect(recibidas).toMatchObject([
      { metodo: 'GET', url: '/sesiones', autorizacion },
    ]);
  });

  it.each([
    '/estaciones',
    '/estaciones/un-id/anclajes',
    '/bicicletas',
    '/bicicletas/un-id',
  ])('reenvía %s a estaciones-bici, con su cuerpo y su token', async (ruta) => {
    const autorizacion = `Bearer ${firmar()}`;
    const estacion = { nombre: 'Calle Mayor', capacidad: 10 };

    await request(app.getHttpServer())
      .post(`/api/v1${ruta}`)
      .set('Authorization', autorizacion)
      .send(estacion);

    expect(recibidas).toEqual([
      {
        metodo: 'POST',
        url: `/estaciones-bici${ruta}`,
        autorizacion,
        cuerpo: JSON.stringify(estacion),
      },
    ]);
  });

  it('reenvía GET /incidencias a incidencias, con sus filtros y su token', async () => {
    const autorizacion = `Bearer ${firmar()}`;

    await request(app.getHttpServer())
      .get('/api/v1/incidencias?estado=ABIERTA')
      .set('Authorization', autorizacion);

    expect(recibidas).toMatchObject([
      {
        metodo: 'GET',
        url: '/incidencias-ms/incidencias?estado=ABIERTA',
        autorizacion,
      },
    ]);
  });

  it.each(['/codigos-activacion', '/codigos-activacion/un-id'])(
    'reenvía %s a usuarios, con su cuerpo y su token',
    async (ruta) => {
      const autorizacion = `Bearer ${firmar()}`;

      await request(app.getHttpServer())
        .post(`/api/v1${ruta}`)
        .set('Authorization', autorizacion)
        .send({});

      expect(recibidas).toEqual([
        { metodo: 'POST', url: ruta, autorizacion, cuerpo: '{}' },
      ]);
    },
  );

  it('reenvía GET /api/v1/limites-uso a usuarios sin /api/v1 manteniendo Authorization', async () => {
    const autorizacion = `Bearer ${firmar()}`;

    await request(app.getHttpServer())
      .get('/api/v1/limites-uso')
      .set('Authorization', autorizacion);

    expect(recibidas).toEqual([
      {
        metodo: 'GET',
        url: '/limites-uso',
        autorizacion,
        cuerpo: '',
      },
    ]);
  });

  it('reenvía PATCH /api/v1/limites-uso a usuarios sin /api/v1 manteniendo Authorization y cuerpo', async () => {
    const autorizacion = `Bearer ${firmar()}`;
    const cuerpo = { limiteDiarioMinutos: 120, limiteSemanalMinutos: 600 };

    await request(app.getHttpServer())
      .patch('/api/v1/limites-uso')
      .set('Authorization', autorizacion)
      .send(cuerpo);

    expect(recibidas).toEqual([
      {
        metodo: 'PATCH',
        url: '/limites-uso',
        autorizacion,
        cuerpo: JSON.stringify(cuerpo),
      },
    ]);
  });

  it('devuelve 401 sin token en GET y PATCH /api/v1/limites-uso sin reenviar a usuarios', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/limites-uso')
      .expect(HttpStatus.UNAUTHORIZED)
      .expect((res) => {
        expect(res.body).toMatchObject({ codigo: 'NO_AUTENTICADO' });
      });

    await request(app.getHttpServer())
      .patch('/api/v1/limites-uso')
      .send({ limiteDiarioMinutos: 120 })
      .expect(HttpStatus.UNAUTHORIZED)
      .expect((res) => {
        expect(res.body).toMatchObject({ codigo: 'NO_AUTENTICADO' });
      });

    expect(recibidas).toEqual([]);
  });

  it.each([
    ['GET', '/solicitudes-alta'],
    ['POST', '/solicitudes-alta/un-id/autorizacion'],
    ['POST', '/solicitudes-alta/un-id/rechazo'],
  ])(
    'reenvía %s %s a usuarios con el token del admin',
    async (metodo, ruta) => {
      const autorizacion = `Bearer ${firmar()}`;

      await request(app.getHttpServer())
        [metodo === 'GET' ? 'get' : 'post'](`/api/v1${ruta}`)
        .set('Authorization', autorizacion);

      expect(recibidas).toMatchObject([{ metodo, url: ruta, autorizacion }]);
    },
  );

  it.each([
    '/api/v1/solicitudes-alta/un-id/autorizacion',
    '/api/v1/solicitudes-alta/un-id/rechazo',
  ])('responde 401 y no reenvía POST %s sin token', async (ruta) => {
    await request(app.getHttpServer())
      .post(ruta)
      .expect(HttpStatus.UNAUTHORIZED);

    expect(recibidas).toEqual([]);
  });

  it.each([
    ['sin token', '/api/v1/sesiones', ''],
    [
      'sin token a la lista de solicitudes de alta',
      '/api/v1/solicitudes-alta',
      '',
    ],
    ['sin token a códigos de activación', '/api/v1/codigos-activacion', ''],
    ['sin token a estaciones', '/api/v1/estaciones', ''],
    ['sin token a bicicletas', '/api/v1/bicicletas', ''],
    ['sin token a alquileres', '/api/v1/alquileres', ''],
    ['sin token a incidencias', '/api/v1/incidencias', ''],
    ['con un token caducado', '/api/v1/sesiones', `Bearer ${firmar(-1)}`],
    ['sin token en un recurso desconocido', '/api/v1/no-existe', ''],
  ])('responde 401 y no reenvía %s', async (_caso, ruta, autorizacion) => {
    await request(app.getHttpServer())
      .get(ruta)
      .set('Authorization', autorizacion)
      .expect(HttpStatus.UNAUTHORIZED)
      .expect({
        codigo: 'NO_AUTENTICADO',
        mensaje: 'Falta el token de acceso o no es válido',
      });

    expect(recibidas).toEqual([]);
  });

  it('responde 502 con el formato común si el microservicio está caído', async () => {
    const registro = jest
      .spyOn(Logger.prototype, 'error')
      .mockReturnValue(undefined);
    await new Promise((resolve) => {
      servicio.close(resolve);
    });

    await request(app.getHttpServer())
      .post('/api/v1/sesiones')
      .send({})
      .expect(HttpStatus.BAD_GATEWAY)
      .expect('Content-Type', /json/)
      .expect({
        codigo: 'SERVICIO_NO_DISPONIBLE',
        mensaje: 'El servicio no está disponible. Inténtalo más tarde',
      });

    registro.mockRestore();
  });

  it('responde 429 al pasarse de intentos de inicio de sesión y no los reenvía', async () => {
    const iniciarSesion = () =>
      request(app.getHttpServer()).post('/api/v1/sesiones').send({});
    // Con el servidor ya escuchando, las peticiones pueden ir a la vez.
    await app.listen(0);
    await Promise.all(
      Array.from({ length: INTENTOS_POR_VENTANA }, () =>
        iniciarSesion().expect(HttpStatus.UNAUTHORIZED),
      ),
    );

    await iniciarSesion()
      .expect(HttpStatus.TOO_MANY_REQUESTS)
      .expect('Content-Type', /json/)
      .expect('Retry-After', /^\d+$/)
      .expect({
        codigo: 'DEMASIADOS_INTENTOS',
        mensaje: 'Demasiados intentos. Espera un minuto y vuelve a probar',
      });

    expect(recibidas).toHaveLength(INTENTOS_POR_VENTANA);
  });

  it('responde 429 al pasarse de solicitudes de alta y no las reenvía', async () => {
    const solicitarAlta = () =>
      request(app.getHttpServer()).post('/api/v1/solicitudes-alta').send({});
    await app.listen(0);
    await Promise.all(
      Array.from({ length: SOLICITUDES_POR_VENTANA }, () =>
        solicitarAlta().expect(HttpStatus.UNAUTHORIZED),
      ),
    );

    await solicitarAlta()
      .expect(HttpStatus.TOO_MANY_REQUESTS)
      .expect('Content-Type', /json/)
      .expect('Retry-After', /^\d+$/)
      .expect({
        codigo: 'DEMASIADAS_SOLICITUDES',
        mensaje: 'Demasiadas solicitudes de alta. Vuelve a probar más tarde',
      });

    expect(recibidas).toHaveLength(SOLICITUDES_POR_VENTANA);
  });

  it('el límite de solicitudes de alta no gasta intentos de inicio de sesión', async () => {
    await app.listen(0);
    await Promise.all(
      Array.from({ length: SOLICITUDES_POR_VENTANA + 1 }, () =>
        request(app.getHttpServer()).post('/api/v1/solicitudes-alta').send({}),
      ),
    );

    await request(app.getHttpServer())
      .post('/api/v1/sesiones')
      .send({})
      .expect(HttpStatus.UNAUTHORIZED);
  });

  it('responde 429 al pasarse de intentos de activación y no los reenvía', async () => {
    const activar = () =>
      request(app.getHttpServer()).post('/api/v1/cuentas').send({});
    await app.listen(0);
    await Promise.all(
      Array.from({ length: ACTIVACIONES_FALLIDAS_POR_VENTANA }, () =>
        activar().expect(HttpStatus.UNAUTHORIZED),
      ),
    );

    await activar()
      .expect(HttpStatus.TOO_MANY_REQUESTS)
      .expect('Content-Type', /json/)
      .expect('Retry-After', /^\d+$/)
      .expect({
        codigo: 'DEMASIADOS_INTENTOS_ACTIVACION',
        mensaje:
          'Demasiados intentos de activar la cuenta. Vuelve a probar más tarde',
      });

    expect(recibidas).toHaveLength(ACTIVACIONES_FALLIDAS_POR_VENTANA);
  });

  it('no cuenta las activaciones correctas para el límite', async () => {
    responder = responderComoServicio('/cuentas');
    // Una detrás de otra: una correcta solo se descuenta al terminar.
    await Array.from({
      length: ACTIVACIONES_FALLIDAS_POR_VENTANA + 1,
    }).reduce<Promise<unknown>>(
      (anterior) =>
        anterior.then(() =>
          request(app.getHttpServer())
            .post('/api/v1/cuentas')
            .send({})
            .expect(HttpStatus.CREATED),
        ),
      Promise.resolve(),
    );

    expect(recibidas).toHaveLength(ACTIVACIONES_FALLIDAS_POR_VENTANA + 1);
  });

  it('el límite de activaciones no gasta el de solicitudes de alta', async () => {
    await app.listen(0);
    await Promise.all(
      Array.from({ length: ACTIVACIONES_FALLIDAS_POR_VENTANA + 1 }, () =>
        request(app.getHttpServer()).post('/api/v1/cuentas').send({}),
      ),
    );

    await request(app.getHttpServer())
      .post('/api/v1/solicitudes-alta')
      .send({})
      .expect(HttpStatus.UNAUTHORIZED);
  });

  it('no arranca si falta JWT_SECRET', async () => {
    process.env.JWT_SECRET = '';

    const arranque = Test.createTestingModule({
      imports: [GatewayModule],
    }).compile();

    await expect(arranque).rejects.toThrow('JWT_SECRET');
  });

  it('no reenvía un recurso desconocido', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/no-existe')
      .set('Authorization', `Bearer ${firmar()}`)
      .expect(HttpStatus.NOT_FOUND);

    expect(recibidas).toEqual([]);
  });
});
