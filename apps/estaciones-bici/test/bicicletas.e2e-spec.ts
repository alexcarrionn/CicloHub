import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  EMISOR_TOKEN,
} from '@app/contratos';
import { EventBusPort } from '@app/shared';
import { BicicletaResponseDto } from '../src/bicicletas/api/dto/bici-response.dto';
import { LimitesGestor } from '../src/planes/aplicacion/limites-gestor';
import { Transaccion } from '../src/bicicletas/aplicacion/transaccion';
import { EstadoBici } from '../src/bicicletas/dominio/estado-bici';
import { RepositorioBicicletasEnMemoria } from '../src/bicicletas/infraestructura/repositorio-bicicletas-en-memoria';
import { TransaccionEnMemoria } from '../src/bicicletas/infraestructura/transaccion-en-memoria';
import { configurarApp } from '../src/configurar-app';
import {
  EstacionesBiciModule,
  PERSISTENCIA_ESTACIONES_BICI,
} from '../src/estaciones-bici.module';
import { AnclajesEstacionResponseDto } from '../src/estaciones/api/dto/anclajes-estacion-response.dto';
import { ConsultaEstadosBicicletasAnclajes } from '../src/estaciones/aplicacion/consulta-estados-bicicletas-anclajes';
import { TransaccionEstaciones } from '../src/estaciones/aplicacion/transaccion-estaciones';
import { TransaccionEstacionesEnMemoria } from '../src/estaciones/infraestructura/transaccion-estaciones-en-memoria';
import { RepositorioEstaciones } from '../src/estaciones/dominio/repositorio-estaciones';
import { RepositorioEstacionesEnMemoria } from '../src/estaciones/infraestructura/repositorio-estaciones-en-memoria';
import { SinBaseDeDatosModule } from './sin-base-de-datos.module';
import { BusEventosEnMemoria } from './bus-eventos-en-memoria';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
/** Máximo del plan en estas pruebas, para no tener que crear 100 bicicletas. */
const MAX_BICICLETAS = 2;

describe('Alta de bicicleta (E3-21, pruebas backend)', () => {
  let app: INestApplication<App>;

  function token(contenido: ContenidoToken): Promise<string> {
    return app.get(JwtService).signAsync(contenido, {
      secret: SECRETO,
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn: 60,
    });
  }

  const tokenGestor = (gestorId = GESTOR_ID) =>
    token({ sub: 'gestor-1', rol: 'GESTOR', gestorId });

  async function darDeAltaEstacion(capacidad: number): Promise<string> {
    const respuesta = await request(app.getHttpServer())
      .post('/estaciones')
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send({
        nombre: 'Calle Mayor, 1',
        codigoPostal: '30001',
        latitud: 37.98,
        longitud: -1.13,
        capacidad,
      })
      .expect(HttpStatus.CREATED);
    return (respuesta.body as { id: string }).id;
  }

  async function darDeAltaBici(cuerpo: object, tokenAcceso?: string) {
    return request(app.getHttpServer())
      .post('/bicicletas')
      .set('Authorization', `Bearer ${tokenAcceso ?? (await tokenGestor())}`)
      .send(cuerpo);
  }

  /** Id de la bici que hay en cada anclaje, o `null` si está libre. */
  async function bicisAncladas(estacionId: string) {
    const respuesta = await request(app.getHttpServer())
      .get(`/estaciones/${estacionId}/anclajes`)
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .expect(HttpStatus.OK);
    const { anclajes } = respuesta.body as AnclajesEstacionResponseDto;
    return anclajes.map((anclaje) => anclaje.bicicletaId);
  }

  beforeAll(() => {
    process.env.JWT_SECRET = SECRETO;
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
  });

  beforeEach(async () => {
    // App nueva en cada caso: los repositorios en memoria empiezan vacíos.
    const estaciones = new RepositorioEstacionesEnMemoria();
    const bicicletas = new RepositorioBicicletasEnMemoria();
    const modulo = await Test.createTestingModule({
      imports: [EstacionesBiciModule],
    })
      .overrideProvider(EventBusPort)
      .useValue(new BusEventosEnMemoria())
      .overrideModule(PERSISTENCIA_ESTACIONES_BICI)
      .useModule(SinBaseDeDatosModule)
      .overrideProvider(RepositorioEstaciones)
      .useValue(estaciones)
      .overrideProvider(ConsultaEstadosBicicletasAnclajes)
      .useValue({
        buscarPorGestor: async (gestorId: string, bicicletaIds: string[]) => {
          const propias = await bicicletas.findByGestor(gestorId);
          return new Map(
            propias
              .filter((bicicleta) => bicicletaIds.includes(bicicleta.id.value))
              .map((bicicleta) => [bicicleta.id.value, bicicleta.estado]),
          );
        },
      })
      .overrideProvider(TransaccionEstaciones)
      .useValue(new TransaccionEstacionesEnMemoria(estaciones))
      .overrideProvider(Transaccion)
      .useValue(new TransaccionEnMemoria({ bicicletas, estaciones }))
      .overrideProvider(LimitesGestor)
      .useValue({
        maxEstaciones: () => Promise.resolve(null),
        maxBicicletas: () => Promise.resolve(MAX_BICICLETAS),
      })
      .compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('201: da de alta la bicicleta DISPONIBLE, con código y fecha de alta, y la ancla', async () => {
    const estacionId = await darDeAltaEstacion(2);
    const antes = Date.now();

    const respuesta = await darDeAltaBici({ estacionId, modelo: 'Urbana 3' });

    expect(respuesta.status).toBe(HttpStatus.CREATED);
    const bici = respuesta.body as BicicletaResponseDto;
    expect(bici.modelo).toBe('Urbana 3');
    expect(bici.estado).toBe(EstadoBici.DISPONIBLE);
    expect(bici.codigoBicicleta).toMatch(/^BICI-[0-9A-F]{12}$/);
    const fechaAlta = new Date(bici.fechaAlta).getTime();
    expect(fechaAlta).toBeGreaterThanOrEqual(antes);
    expect(fechaAlta).toBeLessThanOrEqual(Date.now());
    expect(respuesta.headers.location).toMatch(
      new RegExp(`/bicicletas/${bici.id}$`),
    );
    expect(await bicisAncladas(estacionId)).toEqual([bici.id, null]);
  });

  it.each(['estacionId', 'modelo'])(
    '400: rechaza el alta si falta %s',
    async (campo) => {
      const estacionId = await darDeAltaEstacion(1);

      const respuesta = await darDeAltaBici({
        estacionId,
        modelo: 'Urbana 3',
        [campo]: undefined,
      });

      expect(respuesta.status).toBe(HttpStatus.BAD_REQUEST);
      expect(respuesta.body).toMatchObject({
        codigo: 'VALIDACION',
        errores: [{ campo, codigo: 'CAMPO_OBLIGATORIO' }],
      });
      expect(await bicisAncladas(estacionId)).toEqual([null]);
    },
  );

  it('409: rechaza el alta si la estación no tiene huecos', async () => {
    const estacionId = await darDeAltaEstacion(1);
    await darDeAltaBici({ estacionId, modelo: 'Urbana 3' });

    const respuesta = await darDeAltaBici({ estacionId, modelo: 'Urbana 3' });

    expect(respuesta.status).toBe(HttpStatus.CONFLICT);
    expect(respuesta.body).toEqual({
      codigo: 'ESTACION_SIN_HUECOS',
      mensaje: 'La estación no tiene huecos disponibles',
    });
  });

  it('403: rechaza el alta si el gestor ha llegado al máximo de su plan', async () => {
    const estacionId = await darDeAltaEstacion(MAX_BICICLETAS + 1);
    for (let i = 0; i < MAX_BICICLETAS; i += 1) {
      // eslint-disable-next-line no-await-in-loop -- las altas van de una en una
      await darDeAltaBici({ estacionId, modelo: 'Urbana 3' });
    }

    const respuesta = await darDeAltaBici({ estacionId, modelo: 'Urbana 3' });

    expect(respuesta.status).toBe(HttpStatus.FORBIDDEN);
    expect(respuesta.body).toEqual({
      codigo: 'LIMITE_BICICLETAS',
      mensaje: 'Has llegado al máximo de bicicletas de tu plan',
    });
  });

  it('404: no deja anclar una bicicleta en la estación de otro gestor', async () => {
    const estacionId = await darDeAltaEstacion(1);

    const respuesta = await darDeAltaBici(
      { estacionId, modelo: 'Urbana 3' },
      await tokenGestor(OTRO_GESTOR_ID),
    );

    expect(respuesta.status).toBe(HttpStatus.NOT_FOUND);
    expect(respuesta.body).toEqual({
      codigo: 'ESTACION_NO_ENCONTRADA',
      mensaje: 'No existe la estación',
    });
    expect(await bicisAncladas(estacionId)).toEqual([null]);
  });

  it('403: un USUARIO no puede dar de alta bicicletas', async () => {
    const estacionId = await darDeAltaEstacion(1);

    const respuesta = await darDeAltaBici(
      { estacionId, modelo: 'Urbana 3' },
      await token({ sub: 'usuario-1', rol: 'USUARIO', gestorId: GESTOR_ID }),
    );

    expect(respuesta.status).toBe(HttpStatus.FORBIDDEN);
    expect(respuesta.body).toEqual({
      codigo: 'ROL_NO_PERMITIDO',
      mensaje: 'Tu rol no tiene permiso para esta operación',
    });
    expect(await bicisAncladas(estacionId)).toEqual([null]);
  });
});
