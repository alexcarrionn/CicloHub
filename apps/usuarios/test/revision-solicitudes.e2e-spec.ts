import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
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
import request from 'supertest';
import { App } from 'supertest/types';
import { MensajeOutboxEntity } from '@app/persistencia';
import { DataSource } from 'typeorm';
import { UsuarioEntity } from '../src/autenticacion/infraestructura/usuario.entity';
import { configurarApp } from '../src/configurar-app';
import { GestorEntity } from '../src/gestores/infraestructura/gestor.entity';
import { SolicitudAltaEntity } from '../src/gestores/infraestructura/solicitud-alta.entity';
import { UsuariosModule } from '../src/usuarios.module';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const CONTRASENA = 'contrasena-de-prueba';
const ID_QUE_NO_EXISTE = '3b241101-e2bb-4255-8caf-4136c566a962';
const GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';

interface SolicitudRespuesta {
  id: string;
  email: string;
  plan: string;
  estado: string;
  gestorId?: string;
}

describe('Revisión de solicitudes de alta (E3-85, pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  function token(contenido: ContenidoToken): Promise<string> {
    return app.get(JwtService).signAsync(contenido, {
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn: 60,
    });
  }

  const tokenAdmin = () => token({ sub: 'admin-1', rol: 'ADMIN' });

  /** Pide el alta por la API pública y devuelve la solicitud creada. */
  async function solicitar(
    email: string,
    plan = 'BASICO',
  ): Promise<SolicitudRespuesta> {
    const respuesta = await request(app.getHttpServer())
      .post('/solicitudes-alta')
      .send({
        nombre: 'Lucía',
        apellidos: 'Martínez Pérez',
        organizacion: 'Ayuntamiento de Murcia',
        telefono: '+34968000000',
        email,
        contrasena: CONTRASENA,
        plan,
      })
      .expect(HttpStatus.CREATED);
    return respuesta.body as SolicitudRespuesta;
  }

  function listar(autorizacion?: string): request.Test {
    const peticion = request(app.getHttpServer()).get('/solicitudes-alta');
    return autorizacion
      ? peticion.set('Authorization', autorizacion)
      : peticion;
  }

  function revisar(
    id: string,
    accion: 'autorizacion' | 'rechazo',
    autorizacion?: string,
  ): request.Test {
    const peticion = request(app.getHttpServer()).post(
      `/solicitudes-alta/${id}/${accion}`,
    );
    return autorizacion
      ? peticion.set('Authorization', autorizacion)
      : peticion;
  }

  const comoAdmin = async () => `Bearer ${await tokenAdmin()}`;

  const iniciarSesion = (email: string) =>
    request(app.getHttpServer())
      .post('/sesiones')
      .send({ email, contrasena: CONTRASENA });

  const filas = <T extends object>(entidad: new () => T) =>
    dataSource.getRepository(entidad).find();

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
    await vaciarTablas(dataSource, [
      'solicitudes_alta',
      'gestores',
      'usuarios',
      'outbox',
    ]);
  });

  afterAll(async () => {
    await app.close();
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  describe('Escenario: Ver las solicitudes pendientes', () => {
    it('responde 200 con las pendientes, sus datos y su plan, sin la contraseña', async () => {
      const primera = await solicitar('ana@ayto-uno.es', 'BASICO');
      const segunda = await solicitar('luis@ayto-dos.es', 'PREMIUM');

      const respuesta = await listar(await comoAdmin())
        .expect(HttpStatus.OK)
        .expect('Content-Type', /json/);

      const lista = respuesta.body as Record<string, unknown>[];
      expect(lista).toEqual([
        expect.objectContaining({
          id: primera.id,
          nombre: 'Lucía',
          apellidos: 'Martínez Pérez',
          organizacion: 'Ayuntamiento de Murcia',
          telefono: '+34968000000',
          email: 'ana@ayto-uno.es',
          plan: 'BASICO',
          estado: 'PENDIENTE',
        }),
        expect.objectContaining({ id: segunda.id, plan: 'PREMIUM' }),
      ]);
      lista.forEach((solicitud) => {
        expect(solicitud).not.toHaveProperty('contrasena');
        expect(solicitud).not.toHaveProperty('hashContrasena');
      });
    });

    it('no incluye las ya autorizadas ni las rechazadas', async () => {
      const autorizada = await solicitar('ana@ayto-uno.es');
      const rechazada = await solicitar('luis@ayto-dos.es');
      const pendiente = await solicitar('eva@ayto-tres.es');
      await revisar(autorizada.id, 'autorizacion', await comoAdmin());
      await revisar(rechazada.id, 'rechazo', await comoAdmin());

      const respuesta = await listar(await comoAdmin()).expect(HttpStatus.OK);

      const ids = (respuesta.body as SolicitudRespuesta[]).map((s) => s.id);
      expect(ids).toEqual([pendiente.id]);
    });
  });

  describe('Escenario: Autorizar una solicitud', () => {
    it('responde 200 con la solicitud AUTORIZADA y el id del gestor creado', async () => {
      const solicitud = await solicitar('lucia@ayto-ejemplo.es', 'PREMIUM');

      const respuesta = await revisar(
        solicitud.id,
        'autorizacion',
        await comoAdmin(),
      )
        .expect(HttpStatus.OK)
        .expect('Content-Type', /json/);

      const cuerpo = respuesta.body as SolicitudRespuesta;
      expect(cuerpo).toMatchObject({
        id: solicitud.id,
        estado: 'AUTORIZADA',
        plan: 'PREMIUM',
      });
      expect(cuerpo.gestorId).toEqual(expect.any(String));
    });

    it('guarda la solicitud AUTORIZADA y crea el gestor con el plan que pidió', async () => {
      const solicitud = await solicitar('lucia@ayto-ejemplo.es', 'PREMIUM');

      const respuesta = await revisar(
        solicitud.id,
        'autorizacion',
        await comoAdmin(),
      ).expect(HttpStatus.OK);

      const [fila] = await filas(SolicitudAltaEntity);
      expect(fila.estado).toBe('AUTORIZADA');
      const gestores = await filas(GestorEntity);
      expect(gestores).toEqual([
        expect.objectContaining({
          id: (respuesta.body as SolicitudRespuesta).gestorId,
          organizacion: 'Ayuntamiento de Murcia',
          plan: 'PREMIUM',
        }),
      ]);
    });

    it('el gestor ya puede iniciar sesión, con rol GESTOR y su gestorId en el token', async () => {
      const solicitud = await solicitar('lucia@ayto-ejemplo.es');
      const respuesta = await revisar(
        solicitud.id,
        'autorizacion',
        await comoAdmin(),
      ).expect(HttpStatus.OK);

      const sesion = await iniciarSesion('lucia@ayto-ejemplo.es').expect(
        HttpStatus.OK,
      );

      const contenido = app
        .get(JwtService)
        .decode<ContenidoToken>((sesion.body as { token: string }).token);
      expect(contenido).toMatchObject({
        rol: 'GESTOR',
        gestorId: (respuesta.body as SolicitudRespuesta).gestorId,
      });
    });
  });

  describe('Escenario: Autorizar una solicitud (evento GestorAutorizado)', () => {
    it('deja en el Outbox GestorAutorizado con el gestor y su plan, pendiente de publicar', async () => {
      const solicitud = await solicitar('lucia@ayto-ejemplo.es', 'PREMIUM');

      const respuesta = await revisar(
        solicitud.id,
        'autorizacion',
        await comoAdmin(),
      ).expect(HttpStatus.OK);

      const { gestorId } = respuesta.body as SolicitudRespuesta;
      expect(await filas(MensajeOutboxEntity)).toEqual([
        expect.objectContaining({
          tipo: 'GestorAutorizado',
          topic: 'usuarios.eventos',
          clave: gestorId,
          secuencia: '1',
          publicadoEn: null,
          payload: expect.objectContaining({
            tipo: 'GestorAutorizado',
            datos: { gestorId, plan: 'PREMIUM' },
          }) as unknown,
        }),
      ]);
    });
  });

  describe('Escenario: Rechazar una solicitud', () => {
    it('responde 200 con la solicitud RECHAZADA, la guarda y no crea ningún gestor', async () => {
      const solicitud = await solicitar('lucia@ayto-ejemplo.es');

      const respuesta = await revisar(
        solicitud.id,
        'rechazo',
        await comoAdmin(),
      ).expect(HttpStatus.OK);

      expect(respuesta.body).toMatchObject({
        id: solicitud.id,
        estado: 'RECHAZADA',
      });
      const [fila] = await filas(SolicitudAltaEntity);
      expect(fila.estado).toBe('RECHAZADA');
      expect(await filas(GestorEntity)).toHaveLength(0);
      expect(await filas(UsuarioEntity)).toHaveLength(0);
      expect(await filas(MensajeOutboxEntity)).toHaveLength(0);
    });

    it('con la solicitud rechazada no puede iniciar sesión', async () => {
      const solicitud = await solicitar('lucia@ayto-ejemplo.es');
      await revisar(solicitud.id, 'rechazo', await comoAdmin());

      await iniciarSesion('lucia@ayto-ejemplo.es').expect(
        HttpStatus.UNAUTHORIZED,
      );
    });
  });

  describe('Escenario: Solicitud ya revisada', () => {
    it.each([
      ['autorizada', 'autorizacion', 'autorizacion'],
      ['autorizada', 'autorizacion', 'rechazo'],
      ['rechazada', 'rechazo', 'autorizacion'],
      ['rechazada', 'rechazo', 'rechazo'],
    ] as const)(
      'con la solicitud %s, la %s otra vez responde 409 SOLICITUD_YA_REVISADA y no cambia nada',
      async (_estado, primera, segunda) => {
        const solicitud = await solicitar('lucia@ayto-ejemplo.es');
        await revisar(solicitud.id, primera, await comoAdmin()).expect(
          HttpStatus.OK,
        );
        const gestoresAntes = (await filas(GestorEntity)).length;

        await revisar(solicitud.id, segunda, await comoAdmin())
          .expect(HttpStatus.CONFLICT)
          .expect((respuesta) => {
            expect(respuesta.body).toMatchObject({
              codigo: 'SOLICITUD_YA_REVISADA',
            });
          });

        expect(await filas(GestorEntity)).toHaveLength(gestoresAntes);
      },
    );
  });

  describe('Escenario: Acceso restringido al admin', () => {
    it.each([
      ['GESTOR', { sub: 'gestor-1', rol: 'GESTOR', gestorId: GESTOR_ID }],
      ['USUARIO', { sub: 'usuario-1', rol: 'USUARIO', gestorId: GESTOR_ID }],
    ] as const)(
      'con rol %s responde 403 al consultar, autorizar o rechazar, y no cambia nada',
      async (_rol, contenido) => {
        const solicitud = await solicitar('lucia@ayto-ejemplo.es');
        const autorizacion = `Bearer ${await token(contenido)}`;

        await listar(autorizacion).expect(HttpStatus.FORBIDDEN);
        await revisar(solicitud.id, 'autorizacion', autorizacion).expect(
          HttpStatus.FORBIDDEN,
        );
        await revisar(solicitud.id, 'rechazo', autorizacion).expect(
          HttpStatus.FORBIDDEN,
        );

        const [fila] = await filas(SolicitudAltaEntity);
        expect(fila.estado).toBe('PENDIENTE');
      },
    );

    it('sin token responde 401 al consultar, autorizar o rechazar', async () => {
      const solicitud = await solicitar('lucia@ayto-ejemplo.es');

      await listar().expect(HttpStatus.UNAUTHORIZED);
      await revisar(solicitud.id, 'autorizacion').expect(
        HttpStatus.UNAUTHORIZED,
      );
      await revisar(solicitud.id, 'rechazo').expect(HttpStatus.UNAUTHORIZED);
    });
  });

  describe('Ids', () => {
    it.each(['autorizacion', 'rechazo'] as const)(
      '%s de una solicitud que no existe responde 404 SOLICITUD_NO_ENCONTRADA',
      async (accion) => {
        await revisar(ID_QUE_NO_EXISTE, accion, await comoAdmin())
          .expect(HttpStatus.NOT_FOUND)
          .expect((respuesta) => {
            expect(respuesta.body).toMatchObject({
              codigo: 'SOLICITUD_NO_ENCONTRADA',
            });
          });
      },
    );

    it.each(['autorizacion', 'rechazo'] as const)(
      '%s con un id que no es un UUID responde 400',
      async (accion) => {
        await revisar('no-es-un-uuid', accion, await comoAdmin()).expect(
          HttpStatus.BAD_REQUEST,
        );
      },
    );
  });
});
