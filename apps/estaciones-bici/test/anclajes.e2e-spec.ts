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
import { configurarApp } from '../src/configurar-app';
import {
  EstacionesBiciModule,
  PERSISTENCIA_ESTACIONES_BICI,
} from '../src/estaciones-bici.module';
import { AnclajesEstacionResponseDto } from '../src/estaciones/api/dto/anclajes-estacion-response.dto';
import { ConsultaEstadosBicicletasAnclajes } from '../src/estaciones/aplicacion/consulta-estados-bicicletas-anclajes';
import { RepositorioEstaciones } from '../src/estaciones/dominio/repositorio-estaciones';
import { RepositorioEstacionesEnMemoria } from '../src/estaciones/infraestructura/repositorio-estaciones-en-memoria';
import { TransaccionEstaciones } from '../src/estaciones/aplicacion/transaccion-estaciones';
import { TransaccionEstacionesEnMemoria } from '../src/estaciones/infraestructura/transaccion-estaciones-en-memoria';
import { SinBaseDeDatosModule } from './sin-base-de-datos.module';
import { RepositorioPlanes } from '../src/planes/dominio/repositorio-planes';
import { RepositorioPlanesEnMemoria } from '../src/planes/infraestructura/repositorio-planes-en-memoria';
import { BusEventosEnMemoria } from './bus-eventos-en-memoria';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const ESTACION_INEXISTENTE = '0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c';

describe('Anclajes de una estación (E3-110, pruebas backend)', () => {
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

  async function consultar(estacionId: string, gestorId = GESTOR_ID) {
    return request(app.getHttpServer())
      .get(`/estaciones/${estacionId}/anclajes`)
      .set('Authorization', `Bearer ${await tokenGestor(gestorId)}`);
  }

  async function cambiar(
    estacionId: string,
    numero: number | string,
    cuerpo: object,
    autorizacion?: string,
  ) {
    return request(app.getHttpServer())
      .patch(`/estaciones/${estacionId}/anclajes/${numero}`)
      .set('Authorization', autorizacion ?? `Bearer ${await tokenGestor()}`)
      .send(cuerpo);
  }

  beforeAll(() => {
    process.env.JWT_SECRET = SECRETO;
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
  });

  beforeEach(async () => {
    // App nueva en cada caso: el repositorio en memoria empieza vacío.
    const repositorio = new RepositorioEstacionesEnMemoria();
    const modulo = await Test.createTestingModule({
      imports: [EstacionesBiciModule],
    })
      .overrideProvider(EventBusPort)
      .useValue(new BusEventosEnMemoria())
      .overrideModule(PERSISTENCIA_ESTACIONES_BICI)
      .useModule(SinBaseDeDatosModule)
      .overrideProvider(RepositorioEstaciones)
      .useValue(repositorio)
      // El cambio de estado guarda dentro de una transacción (E3-109)
      .overrideProvider(TransaccionEstaciones)
      .useValue(new TransaccionEstacionesEnMemoria(repositorio))
      .overrideProvider(RepositorioPlanes)
      .useValue(new RepositorioPlanesEnMemoria())
      .overrideProvider(ConsultaEstadosBicicletasAnclajes)
      .useValue({ buscarPorGestor: () => Promise.resolve(new Map()) })
      .compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('el alta crea tantos anclajes como la capacidad, todos OPERATIVO', async () => {
    const estacionId = await darDeAltaEstacion(4);

    const respuesta = await consultar(estacionId);

    expect(respuesta.status).toBe(HttpStatus.OK);
    const cuerpo = respuesta.body as AnclajesEstacionResponseDto;
    expect(cuerpo).toMatchObject({
      estacionId,
      capacidad: 4,
      capacidadUtil: 4,
    });
    expect(
      cuerpo.anclajes.map((a) => [a.numero, a.estado, a.bicicletaId]),
    ).toEqual([
      [1, 'OPERATIVO', null],
      [2, 'OPERATIVO', null],
      [3, 'OPERATIVO', null],
      [4, 'OPERATIVO', null],
    ]);
  });

  it('marca un anclaje libre como AVERIADO y baja la capacidad útil en uno', async () => {
    const estacionId = await darDeAltaEstacion(3);

    const cambio = await cambiar(estacionId, 2, { estado: 'AVERIADO' });

    expect(cambio.status).toBe(HttpStatus.OK);
    expect(cambio.body).toMatchObject({ numero: 2, estado: 'AVERIADO' });
    expect(cambio.body).not.toHaveProperty('bicicletaEstado');
    const cuerpo = (await consultar(estacionId))
      .body as AnclajesEstacionResponseDto;
    expect(cuerpo.capacidadUtil).toBe(2);
    expect(cuerpo.anclajes.map((a) => a.estado)).toEqual([
      'OPERATIVO',
      'AVERIADO',
      'OPERATIVO',
    ]);
  });

  it('vuelve a poner OPERATIVO un anclaje averiado', async () => {
    const estacionId = await darDeAltaEstacion(2);
    await cambiar(estacionId, 1, { estado: 'AVERIADO' });

    const cambio = await cambiar(estacionId, 1, { estado: 'OPERATIVO' });

    expect(cambio.status).toBe(HttpStatus.OK);
    expect(
      ((await consultar(estacionId)).body as AnclajesEstacionResponseDto)
        .capacidadUtil,
    ).toBe(2);
  });

  it('responde 404 ANCLAJE_NO_ENCONTRADO con un número que no existe', async () => {
    const estacionId = await darDeAltaEstacion(2);

    const cambio = await cambiar(estacionId, 3, { estado: 'AVERIADO' });

    expect(cambio.status).toBe(HttpStatus.NOT_FOUND);
    expect(cambio.body).toMatchObject({ codigo: 'ANCLAJE_NO_ENCONTRADO' });
  });

  it('responde 404 con la estación de otro gestor, al consultar y al cambiar', async () => {
    const estacionId = await darDeAltaEstacion(2);

    const consulta = await consultar(estacionId, OTRO_GESTOR_ID);
    const cambio = await cambiar(
      estacionId,
      1,
      { estado: 'AVERIADO' },
      `Bearer ${await tokenGestor(OTRO_GESTOR_ID)}`,
    );

    expect(consulta.status).toBe(HttpStatus.NOT_FOUND);
    expect(consulta.body).toMatchObject({ codigo: 'ESTACION_NO_ENCONTRADA' });
    expect(cambio.status).toBe(HttpStatus.NOT_FOUND);
    expect(
      ((await consultar(estacionId)).body as AnclajesEstacionResponseDto)
        .capacidadUtil,
    ).toBe(2);
  });

  it('responde 404 con una estación que no existe', async () => {
    const respuesta = await consultar(ESTACION_INEXISTENTE);

    expect(respuesta.status).toBe(HttpStatus.NOT_FOUND);
  });

  it.each([{ estado: 'ROTO' }, {}])(
    'responde 400 con un estado no válido: %o',
    async (cuerpo) => {
      const estacionId = await darDeAltaEstacion(2);

      const cambio = await cambiar(estacionId, 1, cuerpo);

      expect(cambio.status).toBe(HttpStatus.BAD_REQUEST);
    },
  );

  it('responde 400 con un id de estación o un número mal formados', async () => {
    const estacionId = await darDeAltaEstacion(2);

    expect((await consultar('no-es-un-uuid')).status).toBe(
      HttpStatus.BAD_REQUEST,
    );
    expect(
      (await cambiar(estacionId, 'uno', { estado: 'AVERIADO' })).status,
    ).toBe(HttpStatus.BAD_REQUEST);
  });

  it('responde 401 sin token y 403 con rol USUARIO', async () => {
    const estacionId = await darDeAltaEstacion(2);
    const tokenUsuario = await token({
      sub: 'usuario-1',
      rol: 'USUARIO',
      gestorId: GESTOR_ID,
    });

    const sinToken = await request(app.getHttpServer()).get(
      `/estaciones/${estacionId}/anclajes`,
    );
    const conUsuario = await cambiar(
      estacionId,
      1,
      { estado: 'AVERIADO' },
      `Bearer ${tokenUsuario}`,
    );

    expect(sinToken.status).toBe(HttpStatus.UNAUTHORIZED);
    expect(conUsuario.status).toBe(HttpStatus.FORBIDDEN);
  });
});
