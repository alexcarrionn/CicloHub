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
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  EMISOR_TOKEN,
  type RolToken,
} from '@app/contratos';
import { ClienteRedisPort } from '../src/cache/cliente-redis.port';
import { GatewayModule } from '../src/gateway.module';
import { ClienteRedisDePrueba } from './cliente-redis-de-prueba';

const SECRETO = 'secreto-solo-para-las-pruebas-de-la-pasarela';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const RUTA = '/api/v1/estaciones';
const LISTADO = [
  { id: 'c56a4180-65aa-42ec-a945-5fd21dec0538', nombre: 'Peña' },
];

function autorizacion(rol: RolToken = 'GESTOR', gestorId = GESTOR_ID): string {
  const token = new JwtService().sign(
    { sub: '3b241101-e2bb-4255-8caf-4136c566a962', rol, gestorId },
    {
      secret: SECRETO,
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn: 60,
    },
  );
  return `Bearer ${token}`;
}

describe('Pasarela: caché del listado de estaciones (E3-203, pruebas backend)', () => {
  let app: INestApplication<App>;
  let servicio: Server;
  let redis: ClienteRedisDePrueba;
  /** Peticiones que han llegado al microservicio, como «GET /estaciones». */
  let recibidas: string[];
  let responder: (req: IncomingMessage, res: ServerResponse) => void;

  const responderCon =
    (estado: number, cuerpo: unknown = LISTADO) =>
    (_req: IncomingMessage, res: ServerResponse) => {
      res.writeHead(estado, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(cuerpo));
    };

  const listar = (token = autorizacion(), ruta = RUTA) =>
    request(app.getHttpServer()).get(ruta).set('Authorization', token);

  beforeEach(async () => {
    recibidas = [];
    responder = responderCon(HttpStatus.OK);
    servicio = createServer((req, res) => {
      recibidas.push(`${req.method} ${req.url}`);
      req.resume();
      req.on('end', () => responder(req, res));
    });
    await new Promise<void>((resolve) => {
      servicio.listen(0, resolve);
    });
    const { port } = servicio.address() as AddressInfo;
    process.env.JWT_SECRET = SECRETO;
    process.env.ESTACIONES_BICI_URL = `http://localhost:${port}`;

    redis = new ClienteRedisDePrueba();
    const modulo = await Test.createTestingModule({ imports: [GatewayModule] })
      .overrideProvider(ClienteRedisPort)
      .useValue(redis)
      .compile();
    app = modulo.createNestApplication({ bodyParser: false });
    await app.init();
  });

  afterEach(async () => {
    delete process.env.JWT_SECRET;
    delete process.env.ESTACIONES_BICI_URL;
    await app.close();
    await new Promise((resolve) => {
      servicio.close(resolve);
    });
  });

  it('la segunda consulta sale de la caché, sin llamar al microservicio', async () => {
    const primera = await listar().expect(HttpStatus.OK);
    // El transportista ve el mismo listado que su gestor
    const segunda = await listar(autorizacion('TRANSPORTISTA'))
      .expect(HttpStatus.OK)
      .expect('Content-Type', /json/);

    expect(primera.headers['x-cache']).toBe('MISS');
    expect(segunda.headers['x-cache']).toBe('HIT');
    expect(primera.body).toEqual(LISTADO);
    expect(segunda.body).toEqual(LISTADO);
    expect(recibidas).toEqual(['GET /estaciones']);
  });

  it('guarda también un listado vacío', async () => {
    responder = responderCon(HttpStatus.OK, []);

    await listar().expect([]);
    await listar().expect([]);

    expect(recibidas).toHaveLength(1);
  });

  it('la disponibilidad se pide siempre al microservicio y no se guarda', async () => {
    const ruta = `${RUTA}/disponibilidad`;
    await listar();

    const primera = await listar(autorizacion('TRANSPORTISTA'), ruta);
    await listar(autorizacion('TRANSPORTISTA'), ruta);

    expect(primera.headers).not.toHaveProperty('x-cache');
    expect(recibidas).toEqual([
      'GET /estaciones',
      'GET /estaciones/disponibilidad',
      'GET /estaciones/disponibilidad',
    ]);
    expect([...redis.datos.keys()]).toEqual([
      `gateway:gestor:${GESTOR_ID}:estaciones`,
    ]);
  });

  it('no mezcla las estaciones de dos gestores', async () => {
    await listar();
    responder = responderCon(HttpStatus.OK, []);

    await listar(autorizacion('GESTOR', OTRO_GESTOR_ID)).expect([]);

    expect(recibidas).toHaveLength(2);
  });

  it('un rol sin permiso recibe el 403 del microservicio aunque haya caché', async () => {
    await listar();
    responder = responderCon(HttpStatus.FORBIDDEN, { codigo: 'ROL' });

    await listar(autorizacion('USUARIO'))
      .expect(HttpStatus.FORBIDDEN)
      .expect({ codigo: 'ROL' });
  });

  it('sin token responde 401 aunque haya caché', async () => {
    await listar();

    await request(app.getHttpServer())
      .get(RUTA)
      .expect(HttpStatus.UNAUTHORIZED);
  });

  it.each([
    ['post', RUTA],
    ['post', `${RUTA}?origen=web`],
    ['patch', `${RUTA}/un-id`],
    ['delete', `${RUTA}/un-id`],
  ] as const)('%s %s borra la caché de ese gestor', async (metodo, ruta) => {
    await listar();
    await listar(autorizacion('GESTOR', OTRO_GESTOR_ID));

    await request(app.getHttpServer())
      [metodo](ruta)
      .set('Authorization', autorizacion())
      .send({ nombre: 'Calle Mayor' })
      .expect(HttpStatus.OK);

    expect([...redis.datos.keys()]).toEqual([
      `gateway:gestor:${OTRO_GESTOR_ID}:estaciones`,
    ]);
  });

  it('si la escritura falla, la caché se queda', async () => {
    await listar();
    responder = responderCon(HttpStatus.CONFLICT, {});

    await request(app.getHttpServer())
      .delete(`${RUTA}/un-id`)
      .set('Authorization', autorizacion())
      .expect(HttpStatus.CONFLICT);

    expect(redis.datos.size).toBe(1);
  });

  it('si el microservicio corta la respuesta, no la guarda ni la da por buena', async () => {
    responder = (_req, res) => {
      res.writeHead(HttpStatus.OK, { 'Content-Length': '100' });
      res.write('[{"id":', () => res.destroy());
    };

    await expect(listar()).rejects.toThrow();

    expect(redis.datos.size).toBe(0);
  });

  it('una consulta que coincide con una edición no deja guardado el listado viejo', async () => {
    const editado = [{ ...LISTADO[0], nombre: 'Calle Mayor' }];
    let terminarConsulta = () => {};
    const consultaEnMarcha = new Promise<void>((resolve) => {
      // Ya ha leído las estaciones, pero todavía no las ha devuelto
      responder = (req, res) => {
        terminarConsulta = () => responderCon(HttpStatus.OK)(req, res);
        resolve();
      };
    });

    const consulta = listar().then((respuesta) => respuesta);
    await consultaEnMarcha;
    responder = responderCon(HttpStatus.OK, editado);
    await request(app.getHttpServer())
      .patch(`${RUTA}/un-id`)
      .set('Authorization', autorizacion())
      .send({ nombre: 'Calle Mayor' })
      .expect(HttpStatus.OK);
    terminarConsulta();

    expect((await consulta).body).toEqual(LISTADO);
    await listar().expect(HttpStatus.OK).expect(editado);
  });

  it('no guarda una respuesta de error', async () => {
    responder = responderCon(HttpStatus.INTERNAL_SERVER_ERROR, {});

    await listar().expect(HttpStatus.INTERNAL_SERVER_ERROR);

    expect(redis.datos.size).toBe(0);
  });

  it.each([
    `${RUTA}?estado=ACTIVA`,
    `${RUTA}/cercanas`,
    `${RUTA}/un-id/anclajes`,
  ])('no usa la caché en GET %s', async (ruta) => {
    await listar(autorizacion(), ruta);
    await listar(autorizacion(), ruta);

    expect(recibidas).toHaveLength(2);
    expect(redis.datos.size).toBe(0);
  });

  it('un HEAD no deja un listado vacío en la caché', async () => {
    await request(app.getHttpServer())
      .head(RUTA)
      .set('Authorization', autorizacion())
      .expect(HttpStatus.OK);

    expect(redis.datos.size).toBe(0);
  });

  it('pide el listado entero aunque el cliente mande If-None-Match', async () => {
    let condicion: string | undefined;
    responder = (req, res) => {
      condicion = req.headers['if-none-match'];
      responderCon(HttpStatus.OK)(req, res);
    };

    await listar().set('If-None-Match', 'W/"otro"').expect(HttpStatus.OK);

    expect(condicion).toBeUndefined();
    expect(redis.datos.size).toBe(1);
  });

  it('con Redis caído responde el microservicio', async () => {
    const aviso = jest
      .spyOn(Logger.prototype, 'warn')
      .mockReturnValue(undefined);
    redis.caido = true;

    await listar().expect(HttpStatus.OK).expect(LISTADO);
    await listar().expect(HttpStatus.OK).expect(LISTADO);

    expect(recibidas).toHaveLength(2);
    expect(aviso).toHaveBeenCalled();
    aviso.mockRestore();
  });

  it('responde 502 si no hay caché y el microservicio está caído', async () => {
    const registro = jest
      .spyOn(Logger.prototype, 'error')
      .mockReturnValue(undefined);
    await new Promise((resolve) => {
      servicio.close(resolve);
    });

    await listar()
      .expect(HttpStatus.BAD_GATEWAY)
      .expect((respuesta) => {
        expect(respuesta.body).toMatchObject({
          codigo: 'SERVICIO_NO_DISPONIBLE',
        });
      });
    registro.mockRestore();
  });
});
