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
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { DataSource } from 'typeorm';
import { CodigoActivacionResponseDto } from '../src/codigos-activacion/api/codigo-activacion-response.dto';
import {
  ALFABETO_CODIGO,
  LONGITUD_CODIGO,
} from '../src/codigos-activacion/dominio/codigo';
import { configurarApp } from '../src/configurar-app';
import { UsuariosModule } from '../src/usuarios.module';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const OTRO_GESTOR_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const MS_SIETE_DIAS = 7 * 24 * 60 * 60 * 1000;
const FORMATO_CODIGO = new RegExp(`^[${ALFABETO_CODIGO}]{${LONGITUD_CODIGO}}$`);

describe('Códigos de activación (E3-22, pruebas backend)', () => {
  let app: INestApplication<App>;

  function token(contenido: ContenidoToken): Promise<string> {
    return app.get(JwtService).signAsync(contenido, {
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn: 60,
    });
  }

  const tokenGestor = (gestorId = GESTOR_ID) =>
    token({ sub: 'gestor-1', rol: 'GESTOR', gestorId });

  async function generar(gestorId = GESTOR_ID, cuerpo: object = {}) {
    const autorizacion = `Bearer ${await tokenGestor(gestorId)}`;
    return request(app.getHttpServer())
      .post('/codigos-activacion')
      .set('Authorization', autorizacion)
      .send(cuerpo);
  }

  async function consultar(id: string, gestorId = GESTOR_ID) {
    const autorizacion = `Bearer ${await tokenGestor(gestorId)}`;
    return request(app.getHttpServer())
      .get(`/codigos-activacion/${id}`)
      .set('Authorization', autorizacion);
  }

  /** Espera la respuesta y comprueba su código HTTP. */
  async function conEstado(
    peticion: Promise<request.Response>,
    estado: HttpStatus,
  ): Promise<request.Response> {
    const respuesta = await peticion;
    expect(respuesta.status).toBe(estado);
    return respuesta;
  }

  let dataSource: DataSource;

  // Contra la base de datos de pruebas (usuarios_test): la app aplica las
  // migraciones al arrancar y cada caso empieza con la tabla vacía.
  beforeAll(async () => {
    process.env.JWT_SECRET = SECRETO;
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_USUARIOS');
    const modulo = await Test.createTestingModule({
      imports: [UsuariosModule],
    }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    dataSource = app.get(DataSource);
    await comprobarBaseDePruebas(dataSource);
  });

  beforeEach(async () => {
    await vaciarTablas(dataSource, ['codigos_activacion']);
  });

  afterAll(async () => {
    await app?.close();
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  describe('POST /codigos-activacion', () => {
    it('un gestor genera un código EMITIDO que caduca a los 7 días', async () => {
      const respuesta = await conEstado(generar(), HttpStatus.CREATED);
      const dto = respuesta.body as CodigoActivacionResponseDto;

      expect(dto.codigo).toMatch(FORMATO_CODIGO);
      expect(dto.estado).toBe('EMITIDO');
      expect(dto.usadoEn).toBeNull();
      expect(Date.parse(dto.caducaEn) - Date.parse(dto.emitidoEn)).toBe(
        MS_SIETE_DIAS,
      );
      expect(respuesta.headers.location).toMatch(
        new RegExp(`/codigos-activacion/${dto.id}$`),
      );
    });

    it('cada código generado es distinto', async () => {
      const primero = await conEstado(generar(), HttpStatus.CREATED);
      const segundo = await conEstado(generar(), HttpStatus.CREATED);

      expect((primero.body as CodigoActivacionResponseDto).codigo).not.toBe(
        (segundo.body as CodigoActivacionResponseDto).codigo,
      );
    });

    it('el código queda ligado al gestor del token, aunque el cuerpo diga otro', async () => {
      const respuesta = await conEstado(
        generar(GESTOR_ID, {
          gestorId: OTRO_GESTOR_ID,
        }),
        HttpStatus.CREATED,
      );
      const { id } = respuesta.body as CodigoActivacionResponseDto;

      await conEstado(consultar(id, GESTOR_ID), HttpStatus.OK);
      await conEstado(consultar(id, OTRO_GESTOR_ID), HttpStatus.NOT_FOUND);
    });

    it('sin token responde 401 NO_AUTENTICADO', async () => {
      const respuesta = await request(app.getHttpServer())
        .post('/codigos-activacion')
        .expect(HttpStatus.UNAUTHORIZED);

      expect(respuesta.body).toMatchObject({ codigo: 'NO_AUTENTICADO' });
    });

    it('con un token no válido responde 401', async () => {
      await request(app.getHttpServer())
        .post('/codigos-activacion')
        .set('Authorization', 'Bearer token-inventado')
        .expect(HttpStatus.UNAUTHORIZED);
    });

    it.each([
      ['USUARIO', { sub: 'u-1', rol: 'USUARIO', gestorId: GESTOR_ID }],
      ['ADMIN', { sub: 'a-1', rol: 'ADMIN' }],
    ] as [string, ContenidoToken][])(
      'un %s recibe 403 ROL_NO_PERMITIDO',
      async (_rol, contenido) => {
        const respuesta = await request(app.getHttpServer())
          .post('/codigos-activacion')
          .set('Authorization', `Bearer ${await token(contenido)}`)
          .expect(HttpStatus.FORBIDDEN);

        expect(respuesta.body).toMatchObject({ codigo: 'ROL_NO_PERMITIDO' });
      },
    );
  });

  describe('GET /codigos-activacion/:id', () => {
    it('el gestor consulta su código', async () => {
      const creado = (await generar()).body as CodigoActivacionResponseDto;

      const respuesta = await conEstado(consultar(creado.id), HttpStatus.OK);

      expect(respuesta.body).toEqual(creado);
    });

    it('otro gestor recibe 404, sin saber que existe', async () => {
      const creado = (await generar()).body as CodigoActivacionResponseDto;

      const respuesta = await conEstado(
        consultar(creado.id, OTRO_GESTOR_ID),
        HttpStatus.NOT_FOUND,
      );

      expect(respuesta.body).toMatchObject({
        codigo: 'CODIGO_ACTIVACION_NO_ENCONTRADO',
      });
    });

    it('un id que no es UUID responde 400', async () => {
      await conEstado(consultar('no-es-un-uuid'), HttpStatus.BAD_REQUEST);
    });
  });
});
