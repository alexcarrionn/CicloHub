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
import { ClienteRedisPort } from '../src/cache/cliente-redis.port';
import { GatewayModule } from '../src/gateway.module';
import { ClienteRedisDePrueba } from './cliente-redis-de-prueba';

const SECRETO = 'secreto-solo-para-las-pruebas-de-la-pasarela';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const RUTA = '/api/v1/estaciones';

const CASOS = 15;
const OPERACIONES_POR_CASO = 25;
const SEMILLA = 2026;

interface Estacion {
  id: string;
  nombre: string;
}

interface Operacion {
  gestorId: string;
  metodo: 'get' | 'post' | 'patch' | 'delete';
  ruta: string;
  nombre?: string;
}

interface Resultado {
  estado: number;
  cuerpo: unknown;
  /** HIT, MISS o nada si la petición no pasa por la caché. */
  cache: string | undefined;
}

/** Números de 0 a 1 que se repiten siempre igual, para reproducir un fallo. */
function generadorConSemilla(semilla: number): () => number {
  let estado = semilla;
  return () => {
    estado = (estado * 48_271) % 2_147_483_647;
    return estado / 2_147_483_647;
  };
}

const aleatorio = generadorConSemilla(SEMILLA);
const entero = (maximo: number) => Math.floor(aleatorio() * maximo);

const leer = (gestorId: string): Operacion => ({
  gestorId,
  metodo: 'get',
  ruta: RUTA,
});

/**
 * La mitad son lecturas, para que haya aciertos de caché. Los ids van del 1 al
 * 6 aunque la estación no exista: así hay también escrituras que fallan (404).
 */
function operacionAleatoria(gestorId: string): Operacion {
  const ruta = `${RUTA}/${1 + entero(6)}`;
  const nombre = `Calle ${entero(1000)}`;
  const opciones: Operacion[] = [
    leer(gestorId),
    leer(gestorId),
    leer(gestorId),
    { gestorId, metodo: 'post', ruta: RUTA, nombre },
    { gestorId, metodo: 'patch', ruta, nombre },
    { gestorId, metodo: 'delete', ruta },
  ];
  return opciones[entero(opciones.length)];
}

/** Acaba con dos consultas seguidas: así la caché acierta al menos una vez. */
const secuencia = (gestorId: string) => [
  ...Array.from({ length: OPERACIONES_POR_CASO - 2 }, () =>
    operacionAleatoria(gestorId),
  ),
  leer(gestorId),
  leer(gestorId),
];

/** Mete las operaciones extra en posiciones al azar, sin cambiar el orden. */
function intercalar(
  operaciones: readonly Operacion[],
  extra: readonly Operacion[],
): Operacion[] {
  const mezcla = [...operaciones];
  let desde = 0;
  extra.forEach((operacion) => {
    desde += entero(mezcla.length - desde + 1);
    mezcla.splice(desde, 0, operacion);
    desde += 1;
  });
  return mezcla;
}

// Casos de origen y lo que se intercala en los de seguimiento.
const casos = Array.from({ length: CASOS }, (_valor, numero) => {
  const origen = secuencia(GESTOR_ID);
  const delOtro = secuencia(OTRO_GESTOR_ID);
  return {
    caso: `caso ${numero + 1}`,
    origen,
    conOtroGestor: intercalar(origen, delOtro),
  };
});

/** Hace de `estaciones-bici`: guarda en memoria las estaciones de cada gestor. */
class ServicioEstacionesDePrueba {
  private estaciones = new Map<string, Estacion[]>();

  private altas = new Map<string, number>();

  reiniciar(): void {
    this.estaciones = new Map();
    this.altas = new Map();
  }

  atender(req: IncomingMessage, cuerpo: string, res: ServerResponse): void {
    const token = (req.headers.authorization ?? '').replace('Bearer ', '');
    const { gestorId } = new JwtService().decode<{ gestorId: string }>(token);
    const [estado, respuesta] = this.resolver(req, cuerpo, gestorId);
    res.writeHead(estado, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(respuesta));
  }

  private resolver(
    req: IncomingMessage,
    cuerpo: string,
    gestorId: string,
  ): [HttpStatus, unknown] {
    const lista = this.estaciones.get(gestorId) ?? [];
    if (req.method === 'GET') {
      return [HttpStatus.OK, lista];
    }
    if (req.method === 'POST') {
      const numero = (this.altas.get(gestorId) ?? 0) + 1;
      const nueva = { ...(JSON.parse(cuerpo) as Estacion), id: `${numero}` };
      this.altas.set(gestorId, numero);
      this.estaciones.set(gestorId, [...lista, nueva]);
      return [HttpStatus.CREATED, nueva];
    }

    const id = req.url?.split('/').pop();
    const estacion = lista.find((candidata) => candidata.id === id);
    if (!estacion) {
      return [HttpStatus.NOT_FOUND, { codigo: 'ESTACION_NO_ENCONTRADA' }];
    }
    if (req.method === 'DELETE') {
      this.estaciones.set(
        gestorId,
        lista.filter((otra) => otra !== estacion),
      );
      return [HttpStatus.OK, estacion];
    }
    const editada = { ...estacion, ...(JSON.parse(cuerpo) as Estacion) };
    this.estaciones.set(
      gestorId,
      lista.map((otra) => (otra === estacion ? editada : otra)),
    );
    return [HttpStatus.OK, editada];
  }
}

// Pruebas metamórficas: no se escribe a mano qué debe responder cada petición
// de una secuencia al azar (problema del oráculo). Se ejecuta dos veces, con un
// cambio que no debería notarse, y se comparan las respuestas.
describe('Caché del listado de estaciones (E3-203, pruebas metamórficas)', () => {
  let app: INestApplication<App>;
  let servidor: Server;
  let redis: ClienteRedisDePrueba;
  const servicio = new ServicioEstacionesDePrueba();

  const token = (gestorId: string) =>
    new JwtService().sign(
      { sub: '3b241101-e2bb-4255-8caf-4136c566a962', rol: 'GESTOR', gestorId },
      {
        secret: SECRETO,
        algorithm: ALGORITMO_TOKEN,
        issuer: EMISOR_TOKEN,
        audience: AUDIENCIA_TOKEN,
        expiresIn: 60,
      },
    );

  async function enviar(operacion: Operacion): Promise<Resultado> {
    const { gestorId, metodo, ruta, nombre } = operacion;
    const peticion = request(app.getHttpServer())
      [metodo](ruta)
      .set('Authorization', `Bearer ${token(gestorId)}`);
    const respuesta = await (nombre ? peticion.send({ nombre }) : peticion);
    return {
      estado: respuesta.status,
      cuerpo: respuesta.body as unknown,
      cache: respuesta.headers['x-cache'],
    };
  }

  /** Ejecuta la secuencia desde cero y devuelve qué respondió cada operación. */
  function ejecutar(
    operaciones: readonly Operacion[],
    { redisCaido = false } = {},
  ): Promise<Map<Operacion, Resultado>> {
    servicio.reiniciar();
    redis.datos.clear();
    redis.caido = redisCaido;
    // De una en una: el orden forma parte del caso.
    return operaciones.reduce(async (anteriores, operacion) => {
      const resultados = await anteriores;
      return resultados.set(operacion, await enviar(operacion));
    }, Promise.resolve(new Map<Operacion, Resultado>()));
  }

  /** Lo que ve el cliente en las operaciones de origen, sin contar X-Cache. */
  const respuestas = (
    origen: readonly Operacion[],
    resultados: Map<Operacion, Resultado>,
  ) =>
    origen.map((operacion) => {
      const resultado = resultados.get(operacion);
      return { estado: resultado?.estado, cuerpo: resultado?.cuerpo };
    });

  const aciertos = (resultados: Map<Operacion, Resultado>) =>
    [...resultados.values()].filter(({ cache }) => cache === 'HIT').length;

  beforeAll(async () => {
    servidor = createServer((req, res) => {
      const trozos: Buffer[] = [];
      req.on('data', (trozo: Buffer) => trozos.push(trozo));
      req.on('end', () =>
        servicio.atender(req, Buffer.concat(trozos).toString(), res),
      );
    });
    await new Promise<void>((resolve) => {
      servidor.listen(0, resolve);
    });
    const { port } = servidor.address() as AddressInfo;
    process.env.JWT_SECRET = SECRETO;
    process.env.ESTACIONES_BICI_URL = `http://localhost:${port}`;
    // Con Redis caído la pasarela avisa en cada petición.
    jest.spyOn(Logger.prototype, 'warn').mockReturnValue(undefined);

    redis = new ClienteRedisDePrueba();
    const modulo = await Test.createTestingModule({ imports: [GatewayModule] })
      .overrideProvider(ClienteRedisPort)
      .useValue(redis)
      .compile();
    app = modulo.createNestApplication({ bodyParser: false });
    await app.init();
  });

  afterAll(async () => {
    delete process.env.JWT_SECRET;
    delete process.env.ESTACIONES_BICI_URL;
    jest.restoreAllMocks();
    await app.close();
    await new Promise((resolve) => {
      servidor.close(resolve);
    });
  });

  describe('RM1, equivalencia: con caché se responde lo mismo que sin ella', () => {
    it.each(casos)('$caso', async ({ origen }) => {
      const conCache = await ejecutar(origen);
      const sinCache = await ejecutar(origen, { redisCaido: true });

      expect(respuestas(origen, conCache)).toEqual(
        respuestas(origen, sinCache),
      );
      // Si no hubiera aciertos, no se estaría probando la caché.
      expect(aciertos(conCache)).toBeGreaterThan(0);
      expect(aciertos(sinCache)).toBe(0);
    });
  });

  describe('RM2, independencia: lo que hace otro gestor no cambia nada', () => {
    it.each(casos)('$caso', async ({ origen, conOtroGestor }) => {
      const solo = await ejecutar(origen);
      const acompanado = await ejecutar(conOtroGestor);

      expect(respuestas(origen, acompanado)).toEqual(respuestas(origen, solo));
      // Tampoco le borra la caché: acierta en las mismas peticiones.
      expect(origen.map((op) => acompanado.get(op)?.cache)).toEqual(
        origen.map((op) => solo.get(op)?.cache),
      );
    });
  });
});
