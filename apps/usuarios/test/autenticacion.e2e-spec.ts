import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { hash } from 'bcryptjs';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  EMISOR_TOKEN,
} from '@app/contratos';
import { Usuario } from '../src/autenticacion/dominio/usuario';
import { Email } from '../src/autenticacion/dominio/email';
import { EstadoUsuario } from '../src/autenticacion/dominio/estado-usuario';
import { RepositorioUsuarios } from '../src/autenticacion/dominio/repositorio-usuarios';
import { Rol } from '../src/autenticacion/dominio/rol';
import { COSTE_BCRYPT } from '../src/autenticacion/infraestructura/cifrador-contrasenas-bcrypt';
import { configurarApp } from '../src/configurar-app';
import { UsuariosModule } from '../src/usuarios.module';
import { datosPersonalesDePrueba } from './datos-personales-de-prueba';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';

const CONTRASENA = 'contrasena-de-prueba';
const GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const EMAIL_USUARIO = 'ana@ejemplo.es';
const EMAIL_GESTOR = 'gestor@ejemplo.es';
const EMAIL_ADMIN = 'admin@ejemplo.es';
const EMAIL_PENDIENTE = 'pendiente@ejemplo.es';

const CREDENCIALES_NO_VALIDAS = {
  codigo: 'CREDENCIALES_NO_VALIDAS',
  mensaje: 'Las credenciales no son válidas',
};

interface DatosUsuario {
  email: string;
  rol: Rol;
  gestorId: string | null;
  estado?: EstadoUsuario;
}

describe('POST /sesiones (pruebas backend)', () => {
  let app: INestApplication<App>;
  let hashContrasena: string;

  async function guardarUsuario(datos: DatosUsuario): Promise<void> {
    const resultado = Usuario.create({
      email: Email.create(datos.email).value as Email,
      hashContrasena,
      rol: datos.rol,
      estado: datos.estado ?? EstadoUsuario.ACTIVO,
      gestorId: datos.gestorId,
      datosPersonales:
        datos.rol === Rol.USUARIO ? datosPersonalesDePrueba() : null,
      privacidadAceptadaEn: null,
    });
    await app.get(RepositorioUsuarios).save(resultado.value as Usuario);
  }

  function iniciarSesion(cuerpo: object) {
    return request(app.getHttpServer()).post('/sesiones').send(cuerpo);
  }

  /** Inicia sesión y devuelve el contenido del token, ya comprobado. */
  async function contenidoDelToken(email: string): Promise<ContenidoToken> {
    const respuesta = await iniciarSesion({
      email,
      contrasena: CONTRASENA,
    }).expect(HttpStatus.OK);
    return app
      .get(JwtService)
      .verifyAsync<ContenidoToken>(
        (respuesta.body as { token: string }).token,
        {
          algorithms: [ALGORITMO_TOKEN],
          issuer: EMISOR_TOKEN,
          audience: AUDIENCIA_TOKEN,
        },
      );
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRETO;
    // Contra la base de datos de pruebas (usuarios_test).
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_USUARIOS');
    hashContrasena = await hash(CONTRASENA, COSTE_BCRYPT);
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  afterEach(async () => {
    await app.close();
  });

  beforeEach(async () => {
    const modulo = await Test.createTestingModule({
      imports: [UsuariosModule],
    }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    const dataSource = app.get(DataSource);
    // Antes de vaciar nada: si no es la base de pruebas, no se sigue.
    await comprobarBaseDePruebas(dataSource);
    await vaciarTablas(dataSource, ['usuarios']);

    await guardarUsuario({
      email: EMAIL_USUARIO,
      rol: Rol.USUARIO,
      gestorId: GESTOR_ID,
    });
    await guardarUsuario({
      email: EMAIL_GESTOR,
      rol: Rol.GESTOR,
      gestorId: GESTOR_ID,
    });
    await guardarUsuario({
      email: EMAIL_ADMIN,
      rol: Rol.ADMIN,
      gestorId: null,
    });
    await guardarUsuario({
      email: EMAIL_PENDIENTE,
      rol: Rol.USUARIO,
      gestorId: GESTOR_ID,
      estado: EstadoUsuario.PENDIENTE,
    });
  });

  it('inicio de sesión correcto: devuelve solo el token', async () => {
    const respuesta = await iniciarSesion({
      email: EMAIL_USUARIO,
      contrasena: CONTRASENA,
    })
      .expect(HttpStatus.OK)
      .expect('Content-Type', /json/);

    expect(respuesta.body).toEqual({ token: expect.any(String) as string });
  });

  it.each([
    ['USUARIO', EMAIL_USUARIO],
    ['GESTOR', EMAIL_GESTOR],
  ])(
    'roles en el token: el de un %s lleva su rol y su gestor',
    async (rol, email) => {
      const contenido = await contenidoDelToken(email);

      expect(contenido).toMatchObject({ rol, gestorId: GESTOR_ID });
      expect(contenido.sub).toEqual(expect.any(String));
    },
  );

  it('roles en el token: el de un ADMIN no lleva gestor', async () => {
    const contenido = await contenidoDelToken(EMAIL_ADMIN);

    expect(contenido.rol).toBe('ADMIN');
    expect(contenido).not.toHaveProperty('gestorId');
  });

  it.each([
    ['contraseña incorrecta', EMAIL_USUARIO],
    ['email no registrado', 'nadie@ejemplo.es'],
    ['cuenta pendiente con contraseña incorrecta', EMAIL_PENDIENTE],
  ])('%s: responde con el mismo error genérico', async (_caso, email) => {
    const respuesta = await iniciarSesion({
      email,
      contrasena: 'otra-contrasena',
    }).expect(HttpStatus.UNAUTHORIZED);

    expect(respuesta.body).toEqual(CREDENCIALES_NO_VALIDAS);
  });

  it.each([
    ['sin email', { contrasena: CONTRASENA }, ['email']],
    ['sin contraseña', { email: EMAIL_USUARIO }, ['contrasena']],
    [
      'con los dos vacíos',
      { email: '', contrasena: '' },
      ['email', 'contrasena'],
    ],
  ])(
    'campos obligatorios %s: indica qué campo falta',
    async (_caso, cuerpo, campos) => {
      const respuesta = await iniciarSesion(cuerpo).expect(
        HttpStatus.BAD_REQUEST,
      );

      expect(respuesta.body).toMatchObject({
        codigo: 'VALIDACION',
        errores: campos.map((campo) => ({
          campo,
          codigo: 'CAMPO_OBLIGATORIO',
        })),
      });
    },
  );

  it('formato de email inválido: responde con un error de validación de email', async () => {
    const respuesta = await iniciarSesion({
      email: 'ana.ejemplo.es',
      contrasena: CONTRASENA,
    }).expect(HttpStatus.BAD_REQUEST);

    expect(respuesta.body).toMatchObject({
      codigo: 'VALIDACION',
      errores: [{ campo: 'email', codigo: 'EMAIL_NO_VALIDO' }],
    });
  });

  it('cuenta pendiente de activación: responde que no está activada', async () => {
    const respuesta = await iniciarSesion({
      email: EMAIL_PENDIENTE,
      contrasena: CONTRASENA,
    }).expect(HttpStatus.FORBIDDEN);

    expect(respuesta.body).toMatchObject({ codigo: 'CUENTA_NO_ACTIVADA' });
  });

  it('rechaza campos que no están previstos, como el rol', async () => {
    const respuesta = await iniciarSesion({
      email: EMAIL_USUARIO,
      contrasena: CONTRASENA,
      rol: 'ADMIN',
    }).expect(HttpStatus.BAD_REQUEST);

    expect(respuesta.body).toMatchObject({
      errores: [{ campo: 'rol', codigo: 'CAMPO_NO_PERMITIDO' }],
    });
  });
});

describe('Arranque de usuarios (pruebas backend)', () => {
  beforeAll(() => {
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_USUARIOS');
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  it('no arranca si falta JWT_SECRET', async () => {
    process.env.JWT_SECRET = '';

    const arranque = Test.createTestingModule({
      imports: [UsuariosModule],
    }).compile();

    await expect(arranque).rejects.toThrow('JWT_SECRET');
  });
});
