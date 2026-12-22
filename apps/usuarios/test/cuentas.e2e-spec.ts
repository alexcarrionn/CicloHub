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
import { UsuarioEntity } from '../src/autenticacion/infraestructura/usuario.entity';
import { Codigo } from '../src/codigos-activacion/dominio/codigo';
import {
  CodigoActivacion,
  DIAS_VIGENCIA_CODIGO,
} from '../src/codigos-activacion/dominio/codigo-activacion';
import { RepositorioCodigosActivacion } from '../src/codigos-activacion/dominio/repositorio-codigos-activacion';
import { CodigoActivacionEntity } from '../src/codigos-activacion/infraestructura/codigo-activacion.entity';
import { configurarApp } from '../src/configurar-app';
import { UsuariosModule } from '../src/usuarios.module';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const CODIGO = 'K7MX2QPA';
const OTRO_CODIGO = 'JKLMNPQR';
const EMAIL = 'ana@ejemplo.es';
const CONTRASENA = 'contrasena-de-prueba';
const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Cuerpo de una activación correcta, con los cambios de cada caso. */
function cuerpo(cambios: object = {}): Record<string, unknown> {
  return {
    codigo: CODIGO,
    email: EMAIL,
    contrasena: CONTRASENA,
    nombre: 'Ana',
    apellidos: 'García López',
    telefono: '+34600000000',
    fechaNacimiento: '2000-02-29',
    aceptaPrivacidad: true,
    ...cambios,
  };
}

/** Un error de validación de un solo campo, con su código. */
const errorDeCampo = (campo: string, codigo: string) => ({
  codigo: 'VALIDACION',
  errores: [{ campo, codigo }],
});

describe('POST /cuentas: activar cuenta (E3-24, pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const activar = (datos: object) =>
    request(app.getHttpServer()).post('/cuentas').send(datos);

  const usuariosGuardados = () =>
    dataSource.getRepository(UsuarioEntity).find();

  const filaCodigo = (codigo = CODIGO) =>
    dataSource.getRepository(CodigoActivacionEntity).findOneBy({ codigo });

  /** Guarda un código del gestor, emitido en `emitidoEn`. */
  async function guardarCodigo(
    codigo = CODIGO,
    emitidoEn = new Date(),
  ): Promise<CodigoActivacion> {
    const codigoActivacion = CodigoActivacion.create({
      codigo: Codigo.create(codigo).value as Codigo,
      gestorId: GESTOR_ID,
      ahora: emitidoEn,
    });
    await app.get(RepositorioCodigosActivacion).save(codigoActivacion);
    return codigoActivacion;
  }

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
    // Antes de vaciar nada: si no es la base de pruebas, no se sigue.
    await comprobarBaseDePruebas(dataSource);
  });

  beforeEach(async () => {
    await vaciarTablas(dataSource, ['usuarios', 'codigos_activacion']);
  });

  afterAll(async () => {
    await app?.close();
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  describe('Escenario: Activación correcta', () => {
    it('crea la cuenta activa en el gestor del código, marca el código como usado y deja iniciar sesión', async () => {
      await guardarCodigo();

      const respuesta = await activar(cuerpo())
        .expect(HttpStatus.CREATED)
        .expect('Content-Type', /json/);

      const { id } = respuesta.body as { id: string };
      expect(respuesta.body).toEqual({
        id,
        email: EMAIL,
        rol: 'USUARIO',
        estado: 'ACTIVO',
        gestorId: GESTOR_ID,
      });
      expect(respuesta.headers.location).toMatch(new RegExp(`/cuentas/${id}$`));

      // Efecto en la base de datos (tema 8: una respuesta 201 no basta).
      expect(await usuariosGuardados()).toMatchObject([
        { id, email: EMAIL, estado: 'ACTIVO', gestorId: GESTOR_ID },
      ]);
      expect((await filaCodigo())?.usadoEn).not.toBeNull();

      const sesion = await request(app.getHttpServer())
        .post('/sesiones')
        .send({ email: EMAIL, contrasena: CONTRASENA })
        .expect(HttpStatus.OK);
      const contenido = await app
        .get(JwtService)
        .verifyAsync<ContenidoToken>((sesion.body as { token: string }).token, {
          algorithms: [ALGORITMO_TOKEN],
          issuer: EMISOR_TOKEN,
          audience: AUDIENCIA_TOKEN,
        });
      expect(contenido).toMatchObject({
        sub: id,
        rol: 'USUARIO',
        gestorId: GESTOR_ID,
      });
    });
  });

  describe('Escenario: Campos obligatorios vacíos', () => {
    it.each([
      'codigo',
      'email',
      'contrasena',
      'nombre',
      'apellidos',
      'telefono',
      'fechaNacimiento',
      'aceptaPrivacidad',
    ])('sin %s, indica qué campo falta y no crea la cuenta', async (campo) => {
      await guardarCodigo();

      const respuesta = await activar(cuerpo({ [campo]: undefined })).expect(
        HttpStatus.BAD_REQUEST,
      );

      expect(respuesta.body).toMatchObject(
        errorDeCampo(campo, 'CAMPO_OBLIGATORIO'),
      );
      expect(await usuariosGuardados()).toHaveLength(0);
    });
  });

  describe('Escenario: Código que no existe', () => {
    it.each([
      ['no está guardado', OTRO_CODIGO],
      ['está mal escrito', 'mal'],
    ])(
      'responde código no válido si %s y no crea la cuenta',
      async (_caso, codigo) => {
        await guardarCodigo();

        const respuesta = await activar(cuerpo({ codigo })).expect(
          HttpStatus.BAD_REQUEST,
        );

        expect(respuesta.body).toMatchObject({ codigo: 'CODIGO_NO_VALIDO' });
        expect(await usuariosGuardados()).toHaveLength(0);
      },
    );
    // Revisión de Samu: antes se miraba primero el email y respondía 409, lo
    // que dejaba averiguar con un código inventado quién tiene cuenta.
    it('responde código no válido aunque el email ya tenga cuenta, sin revelarlo', async () => {
      await guardarCodigo();
      await activar(cuerpo()).expect(HttpStatus.CREATED);

      const respuesta = await activar(cuerpo({ codigo: OTRO_CODIGO })).expect(
        HttpStatus.BAD_REQUEST,
      );

      expect(respuesta.body).toMatchObject({ codigo: 'CODIGO_NO_VALIDO' });
      expect(await usuariosGuardados()).toHaveLength(1);
    });
  });

  describe('Escenario: Código caducado', () => {
    it('responde código caducado y no crea la cuenta', async () => {
      await guardarCodigo(
        CODIGO,
        new Date(Date.now() - DIAS_VIGENCIA_CODIGO * MS_POR_DIA - 1),
      );

      const respuesta = await activar(cuerpo()).expect(HttpStatus.CONFLICT);

      expect(respuesta.body).toMatchObject({ codigo: 'CODIGO_CADUCADO' });
      expect(await usuariosGuardados()).toHaveLength(0);
    });
  });

  describe('Escenario: Código ya usado', () => {
    it('responde código ya usado y no crea la cuenta', async () => {
      const codigo = await guardarCodigo();
      codigo.usar(new Date());
      await app.get(RepositorioCodigosActivacion).save(codigo);

      const respuesta = await activar(cuerpo()).expect(HttpStatus.CONFLICT);

      expect(respuesta.body).toMatchObject({ codigo: 'CODIGO_YA_USADO' });
      expect(await usuariosGuardados()).toHaveLength(0);
    });

    it('si dos activaciones usan el mismo código a la vez, solo una crea la cuenta', async () => {
      await guardarCodigo();

      const respuestas = await Promise.all([
        activar(cuerpo({ email: 'uno@ejemplo.es' })),
        activar(cuerpo({ email: 'dos@ejemplo.es' })),
      ]);

      expect(respuestas.map((r) => r.status).sort()).toEqual([
        HttpStatus.CREATED,
        HttpStatus.CONFLICT,
      ]);
      expect(await usuariosGuardados()).toHaveLength(1);
    });
  });

  describe('Escenario: Email ya registrado', () => {
    it('responde email ya registrado y no gasta el segundo código', async () => {
      await guardarCodigo();
      await guardarCodigo(OTRO_CODIGO);
      await activar(cuerpo()).expect(HttpStatus.CREATED);

      const respuesta = await activar(cuerpo({ codigo: OTRO_CODIGO })).expect(
        HttpStatus.CONFLICT,
      );

      expect(respuesta.body).toMatchObject({ codigo: 'EMAIL_YA_REGISTRADO' });
      expect(await usuariosGuardados()).toHaveLength(1);
      expect((await filaCodigo(OTRO_CODIGO))?.usadoEn).toBeNull();
    });

    it('si dos activaciones con el mismo email llegan a la vez, solo una crea la cuenta', async () => {
      await guardarCodigo();
      await guardarCodigo(OTRO_CODIGO);

      const respuestas = await Promise.all([
        activar(cuerpo()),
        activar(cuerpo({ codigo: OTRO_CODIGO })),
      ]);

      expect(respuestas.map((r) => r.status).sort()).toEqual([
        HttpStatus.CREATED,
        HttpStatus.CONFLICT,
      ]);
      expect(await usuariosGuardados()).toHaveLength(1);
      const usados = await dataSource
        .getRepository(CodigoActivacionEntity)
        .find();
      expect(usados.filter((c) => c.usadoEn !== null)).toHaveLength(1);
    });
  });

  describe('Escenario: Usuario menor de 16 años', () => {
    it('responde edad mínima y no crea la cuenta', async () => {
      await guardarCodigo();

      const respuesta = await activar(
        cuerpo({ fechaNacimiento: '2020-01-01' }),
      ).expect(HttpStatus.BAD_REQUEST);

      expect(respuesta.body).toMatchObject({
        codigo: 'EDAD_MINIMA_NO_ALCANZADA',
      });
      expect(await usuariosGuardados()).toHaveLength(0);
    });
  });

  describe('Escenario: Fecha de nacimiento inválida', () => {
    it.each([
      ['futura', '2999-01-01'],
      ['con formato incorrecto', '29/02/2000'],
      ['que no existe', '2001-02-29'],
      ['anterior a 1900 (año 0)', '0000-01-01'],
    ])('responde fecha no válida si es %s', async (_caso, fechaNacimiento) => {
      await guardarCodigo();

      const respuesta = await activar(cuerpo({ fechaNacimiento })).expect(
        HttpStatus.BAD_REQUEST,
      );

      expect(respuesta.body).toMatchObject(
        errorDeCampo('fechaNacimiento', 'FECHA_NACIMIENTO_NO_VALIDA'),
      );
      expect(await usuariosGuardados()).toHaveLength(0);
    });
  });

  describe('Escenario: Teléfono inválido', () => {
    it.each([
      ['con letras', '+3460000000a'],
      ['sin prefijo', '600000000'],
      ['demasiado corto', '+600000000'],
      ['demasiado largo', '+3516000000000'],
    ])('responde teléfono no válido si es %s', async (_caso, telefono) => {
      await guardarCodigo();

      const respuesta = await activar(cuerpo({ telefono })).expect(
        HttpStatus.BAD_REQUEST,
      );

      expect(respuesta.body).toMatchObject(
        errorDeCampo('telefono', 'TELEFONO_NO_VALIDO'),
      );
      expect(await usuariosGuardados()).toHaveLength(0);
    });
  });

  describe('Escenario: Política de privacidad', () => {
    it('sin aceptarla, responde política no aceptada y no crea la cuenta', async () => {
      await guardarCodigo();

      const respuesta = await activar(
        cuerpo({ aceptaPrivacidad: false }),
      ).expect(HttpStatus.BAD_REQUEST);

      expect(respuesta.body).toMatchObject({ codigo: 'POLITICA_NO_ACEPTADA' });
      expect(await usuariosGuardados()).toHaveLength(0);
      expect((await filaCodigo())?.usadoEn).toBeNull();
    });

    it('si la acepta, guarda la aceptación con su fecha (E3-82)', async () => {
      await guardarCodigo();
      const antes = Date.now();

      await activar(cuerpo()).expect(HttpStatus.CREATED);

      const [usuario] = await usuariosGuardados();
      const aceptadaEn = usuario.privacidadAceptadaEn?.getTime() ?? 0;
      expect(aceptadaEn).toBeGreaterThanOrEqual(antes - 1000);
      expect(aceptadaEn).toBeLessThanOrEqual(Date.now());
    });
  });

  describe('Multi-tenant', () => {
    it('rechaza un gestorId en el cuerpo: el gestor sale del código', async () => {
      await guardarCodigo();

      const respuesta = await activar(
        cuerpo({ gestorId: '7c9e6679-7425-40de-944b-e07fc1f90ae7' }),
      ).expect(HttpStatus.BAD_REQUEST);

      expect(respuesta.body).toMatchObject(
        errorDeCampo('gestorId', 'CAMPO_NO_PERMITIDO'),
      );
      expect(await usuariosGuardados()).toHaveLength(0);
    });
  });
});
