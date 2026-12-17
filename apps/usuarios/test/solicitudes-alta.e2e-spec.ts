import { HttpStatus, INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { Email } from '../src/autenticacion/dominio/email';
import { EstadoUsuario } from '../src/autenticacion/dominio/estado-usuario';
import { RepositorioUsuarios } from '../src/autenticacion/dominio/repositorio-usuarios';
import { Rol } from '../src/autenticacion/dominio/rol';
import { Usuario } from '../src/autenticacion/dominio/usuario';
import { configurarApp } from '../src/configurar-app';
import { EstadoSolicitud } from '../src/gestores/dominio/estado-solicitud';
import { RepositorioSolicitudesAlta } from '../src/gestores/dominio/repositorio-solicitudes-alta';
import { SolicitudAlta } from '../src/gestores/dominio/solicitud-alta';
import { RepositorioSolicitudesAltaEnMemoria } from '../src/gestores/infraestructura/repositorio-solicitudes-alta-en-memoria';
import { PERSISTENCIA_USUARIOS, UsuariosModule } from '../src/usuarios.module';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const EMAIL = 'lucia@ayto-ejemplo.es';
const CONTRASENA = 'contrasena-de-prueba';

/** Una solicitud correcta, con los cambios que necesite cada caso. */
function cuerpoSolicitud(cambios: Record<string, unknown> = {}) {
  return {
    nombre: 'Lucía',
    apellidos: 'Martínez Pérez',
    organizacion: 'Ayuntamiento de Murcia',
    telefono: '+34968000000',
    email: EMAIL,
    contrasena: CONTRASENA,
    plan: 'BASICO',
    ...cambios,
  };
}

/**
 * Sustituye a la conexión con PostgreSQL: las solicitudes aún se guardan en el
 * repositorio en memoria.
 */
@Module({})
class SinBaseDeDatosModule {}

describe('POST /solicitudes-alta (pruebas backend)', () => {
  let app: INestApplication<App>;

  const solicitar = (cuerpo: object) =>
    request(app.getHttpServer()).post('/solicitudes-alta').send(cuerpo);

  /** Solicitudes guardadas, para comprobar el efecto de cada petición. */
  const guardadas = () =>
    app
      .get<RepositorioSolicitudesAltaEnMemoria>(RepositorioSolicitudesAlta)
      .todas();

  beforeAll(() => {
    process.env.JWT_SECRET = SECRETO;
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
  });

  beforeEach(async () => {
    // App nueva en cada caso: los repositorios en memoria empiezan vacíos.
    const modulo = await Test.createTestingModule({
      imports: [UsuariosModule],
    })
      .overrideModule(PERSISTENCIA_USUARIOS)
      .useModule(SinBaseDeDatosModule)
      .compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('Escenario: Solicitud correcta', () => {
    it('responde 201 con la solicitud pendiente, su Location y sin la contraseña', async () => {
      const respuesta = await solicitar(cuerpoSolicitud())
        .expect(HttpStatus.CREATED)
        .expect('Content-Type', /json/);

      const cuerpo = respuesta.body as Record<string, unknown>;
      expect(cuerpo).toMatchObject({
        nombre: 'Lucía',
        apellidos: 'Martínez Pérez',
        organizacion: 'Ayuntamiento de Murcia',
        telefono: '+34968000000',
        email: EMAIL,
        plan: 'BASICO',
        estado: 'PENDIENTE',
      });
      expect(cuerpo).not.toHaveProperty('contrasena');
      expect(cuerpo).not.toHaveProperty('hashContrasena');
      expect(respuesta.headers.location).toMatch(
        new RegExp(`/solicitudes-alta/${String(cuerpo.id)}$`),
      );
    });

    it('la guarda pendiente y con la contraseña cifrada, nunca en claro', async () => {
      await solicitar(cuerpoSolicitud()).expect(HttpStatus.CREATED);

      const [solicitud] = guardadas();
      expect(guardadas()).toHaveLength(1);
      expect(solicitud.estado).toBe(EstadoSolicitud.PENDIENTE);
      expect(solicitud.hashContrasena).not.toBe(CONTRASENA);
      expect(solicitud.hashContrasena).toMatch(/^\$2[aby]\$/);
    });
  });

  describe('Escenario: Plan no válido', () => {
    it('responde 400 PLAN_NO_VALIDO y no la guarda', async () => {
      await solicitar(cuerpoSolicitud({ plan: 'ORO' }))
        .expect(HttpStatus.BAD_REQUEST)
        .expect((respuesta) => {
          expect(respuesta.body).toMatchObject({ codigo: 'PLAN_NO_VALIDO' });
        });

      expect(guardadas()).toHaveLength(0);
    });
  });

  describe('Escenario: Contraseña demasiado corta', () => {
    it.each([
      ['7 caracteres', 'a'.repeat(7), HttpStatus.BAD_REQUEST],
      ['8 caracteres', 'a'.repeat(8), HttpStatus.CREATED],
    ])('con %s responde %s', async (_caso, contrasena, esperado) => {
      const respuesta = await solicitar(cuerpoSolicitud({ contrasena })).expect(
        esperado,
      );

      if (esperado === HttpStatus.BAD_REQUEST) {
        expect(respuesta.body).toMatchObject({
          codigo: 'CONTRASENA_NO_VALIDA',
        });
        expect(guardadas()).toHaveLength(0);
      }
    });
  });

  describe('Escenario: Campos obligatorios vacíos', () => {
    it.each([
      'nombre',
      'apellidos',
      'organizacion',
      'telefono',
      'email',
      'contrasena',
      'plan',
    ])('sin %s responde 400 VALIDACION con ese campo', async (campo) => {
      const cuerpo: Record<string, unknown> = cuerpoSolicitud();
      delete cuerpo[campo];

      const respuesta = await solicitar(cuerpo).expect(HttpStatus.BAD_REQUEST);

      expect(respuesta.body).toMatchObject({
        codigo: 'VALIDACION',
        errores: [{ campo, codigo: 'CAMPO_OBLIGATORIO' }],
      });
      expect(guardadas()).toHaveLength(0);
    });

    it.each([
      ['email', { email: 'no-es-un-email' }, 'EMAIL_NO_VALIDO'],
      ['telefono', { telefono: '96800000a' }, 'VALOR_NO_VALIDO'],
      ['nombre', { nombre: '   ' }, 'VALOR_NO_VALIDO'],
    ])(
      'con %s mal formado responde 400 VALIDACION con ese campo',
      async (campo, cambios, codigo) => {
        const respuesta = await solicitar(cuerpoSolicitud(cambios)).expect(
          HttpStatus.BAD_REQUEST,
        );

        expect(respuesta.body).toMatchObject({
          codigo: 'VALIDACION',
          errores: [{ campo, codigo }],
        });
        expect(guardadas()).toHaveLength(0);
      },
    );
  });

  describe('Escenario: Solicitud duplicada', () => {
    it('responde 409 si ya hay una solicitud pendiente con ese email', async () => {
      await solicitar(cuerpoSolicitud()).expect(HttpStatus.CREATED);

      await solicitar(cuerpoSolicitud({ email: EMAIL.toUpperCase() }))
        .expect(HttpStatus.CONFLICT)
        .expect((respuesta) => {
          expect(respuesta.body).toMatchObject({
            codigo: 'SOLICITUD_DUPLICADA',
          });
        });
      expect(guardadas()).toHaveLength(1);
    });

    it('responde 409 si ya hay un gestor con ese email', async () => {
      const gestor = Usuario.create({
        email: Email.create(EMAIL).value as Email,
        hashContrasena: 'hash-de-prueba',
        rol: Rol.GESTOR,
        estado: EstadoUsuario.ACTIVO,
        gestorId: '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10',
        datosPersonales: null,
      }).value as Usuario;
      await app.get(RepositorioUsuarios).save(gestor);

      await solicitar(cuerpoSolicitud()).expect(HttpStatus.CONFLICT);

      expect(guardadas()).toHaveLength(0);
    });
  });

  describe('Escenario: No puede operar hasta que la autoricen', () => {
    it('con la solicitud pendiente, no puede iniciar sesión', async () => {
      await solicitar(cuerpoSolicitud()).expect(HttpStatus.CREATED);

      await request(app.getHttpServer())
        .post('/sesiones')
        .send({ email: EMAIL, contrasena: CONTRASENA })
        .expect(HttpStatus.UNAUTHORIZED)
        .expect((respuesta) => {
          expect(respuesta.body).toMatchObject({
            codigo: 'CREDENCIALES_NO_VALIDAS',
          });
        });
    });

    it('con la solicitud rechazada, no puede iniciar sesión', async () => {
      await solicitar(cuerpoSolicitud()).expect(HttpStatus.CREATED);
      const [pendiente] = guardadas();
      const rechazada = SolicitudAlta.create(
        {
          nombre: pendiente.nombre,
          apellidos: pendiente.apellidos,
          organizacion: pendiente.organizacion,
          telefono: pendiente.telefono,
          email: pendiente.email,
          hashContrasena: pendiente.hashContrasena,
          plan: pendiente.plan,
          estado: EstadoSolicitud.RECHAZADA,
        },
        pendiente.id,
      ).value as SolicitudAlta;
      await app.get(RepositorioSolicitudesAlta).save(rechazada);

      await request(app.getHttpServer())
        .post('/sesiones')
        .send({ email: EMAIL, contrasena: CONTRASENA })
        .expect(HttpStatus.UNAUTHORIZED);
    });
  });
});
