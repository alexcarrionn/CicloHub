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
import { LimitesGestor } from '../src/planes/aplicacion/limites-gestor';
import { Transaccion } from '../src/bicicletas/aplicacion/transaccion';
import { RepositorioBicicletasEnMemoria } from '../src/bicicletas/infraestructura/repositorio-bicicletas-en-memoria';
import { TransaccionEnMemoria } from '../src/bicicletas/infraestructura/transaccion-en-memoria';
import { configurarApp } from '../src/configurar-app';
import {
  EstacionesBiciModule,
  PERSISTENCIA_ESTACIONES_BICI,
} from '../src/estaciones-bici.module';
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
const CUERPO_ESTACION = {
  nombre: 'Calle Mayor, 1',
  codigoPostal: '30001',
  latitud: 37.98,
  longitud: -1.13,
  capacidad: 1,
};

describe('Aislamiento por gestor (E3-29, pruebas backend)', () => {
  let app: INestApplication<App>;
  let estaciones: RepositorioEstacionesEnMemoria;
  let bicicletas: RepositorioBicicletasEnMemoria;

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

  async function darDeAltaEstacion(): Promise<string> {
    const respuesta = await request(app.getHttpServer())
      .post('/estaciones')
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send(CUERPO_ESTACION)
      .expect(HttpStatus.CREATED);
    return (respuesta.body as { id: string }).id;
  }

  beforeAll(() => {
    process.env.JWT_SECRET = SECRETO;
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
  });

  beforeEach(async () => {
    // App nueva en cada caso: los repositorios en memoria empiezan vacíos.
    estaciones = new RepositorioEstacionesEnMemoria();
    bicicletas = new RepositorioBicicletasEnMemoria();
    const modulo = await Test.createTestingModule({
      imports: [EstacionesBiciModule],
    })
      .overrideProvider(EventBusPort)
      .useValue(new BusEventosEnMemoria())
      .overrideModule(PERSISTENCIA_ESTACIONES_BICI)
      .useModule(SinBaseDeDatosModule)
      .overrideProvider(RepositorioEstaciones)
      .useValue(estaciones)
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

  // El gestorId sale siempre del token: si llega en el cuerpo, el
  // ValidationPipe (whitelist y forbidNonWhitelisted) lo rechaza.
  it.each([
    {
      ruta: '/estaciones',
      cuerpo: () => ({ ...CUERPO_ESTACION, gestorId: OTRO_GESTOR_ID }),
    },
    {
      ruta: '/bicicletas',
      cuerpo: (estacionId: string) => ({
        estacionId,
        modelo: 'Urbana 3',
        gestorId: OTRO_GESTOR_ID,
      }),
    },
  ])(
    '400: no acepta gestorId en el cuerpo de $ruta y no guarda nada',
    async ({ ruta, cuerpo }) => {
      const estacionId = await darDeAltaEstacion();

      const respuesta = await request(app.getHttpServer())
        .post(ruta)
        .set('Authorization', `Bearer ${await tokenGestor()}`)
        .send(cuerpo(estacionId));

      expect(respuesta.status).toBe(HttpStatus.BAD_REQUEST);
      expect(respuesta.body).toMatchObject({
        errores: [{ campo: 'gestorId', codigo: 'CAMPO_NO_PERMITIDO' }],
      });
      expect(estaciones.todas()).toHaveLength(1);
      expect(bicicletas.todas()).toHaveLength(0);
    },
  );

  it('401: rechaza un token de GESTOR que no lleva gestorId', async () => {
    const tokenSinGestor = await token({ sub: 'gestor-1', rol: 'GESTOR' });

    const respuesta = await request(app.getHttpServer())
      .post('/estaciones')
      .set('Authorization', `Bearer ${tokenSinGestor}`)
      .send(CUERPO_ESTACION);

    expect(respuesta.status).toBe(HttpStatus.UNAUTHORIZED);
    expect(respuesta.body).toMatchObject({ codigo: 'NO_AUTENTICADO' });
    expect(estaciones.todas()).toHaveLength(0);
  });
});
