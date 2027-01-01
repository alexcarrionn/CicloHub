import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  EMISOR_TOKEN,
} from '@app/contratos';
import { MensajeOutboxEntity } from '@app/persistencia';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { configurarApp } from '../src/configurar-app';
import { GestorEntity } from '../src/gestores/infraestructura/gestor.entity';
import { UsuariosModule } from '../src/usuarios.module';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const CONTRASENA = 'contrasena-de-prueba';
const ID_INEXISTENTE = '3b241101-e2bb-4255-8caf-4136c566a962';

describe('Límites de uso del gestor (E3-86, pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  function token(contenido: ContenidoToken, expiresIn = 60): Promise<string> {
    return app.get(JwtService).signAsync(contenido, {
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn,
    });
  }

  const comoAdmin = async () =>
    `Bearer ${await token({ sub: 'admin-1', rol: 'ADMIN' })}`;

  async function crearGestorAutenticado(
    email: string,
    plan: 'BASICO' | 'PREMIUM' = 'BASICO',
  ): Promise<{ gestorId: string; autorizacion: string }> {
    const solicitud = await request(app.getHttpServer())
      .post('/solicitudes-alta')
      .send({
        nombre: 'Lucía',
        apellidos: 'Martínez Pérez',
        organizacion: `Ayuntamiento (${email})`,
        telefono: '+34968000000',
        email,
        contrasena: CONTRASENA,
        plan,
      })
      .expect(HttpStatus.CREATED);

    const autorizacionRes = await request(app.getHttpServer())
      .post(
        `/solicitudes-alta/${(solicitud.body as { id: string }).id}/autorizacion`,
      )
      .set('Authorization', await comoAdmin())
      .expect(HttpStatus.OK);

    const { gestorId } = autorizacionRes.body as { gestorId: string };

    const sesion = await request(app.getHttpServer())
      .post('/sesiones')
      .send({ email, contrasena: CONTRASENA })
      .expect(HttpStatus.OK);

    return {
      gestorId,
      autorizacion: `Bearer ${(sesion.body as { token: string }).token}`,
    };
  }

  const consultar = (autorizacion?: string) => {
    const peticion = request(app.getHttpServer()).get('/limites-uso');
    return autorizacion
      ? peticion.set('Authorization', autorizacion)
      : peticion;
  };

  const cambiar = (cuerpo?: unknown, autorizacion?: string) => {
    let peticion = request(app.getHttpServer()).patch('/limites-uso');
    if (autorizacion) {
      peticion = peticion.set('Authorization', autorizacion);
    }
    if (cuerpo !== undefined) {
      peticion = peticion.send(cuerpo as object);
    }
    return peticion;
  };

  const filas = <T extends object>(entidad: new () => T) =>
    dataSource
      .getRepository(entidad)
      .find({ order: { secuencia: 'ASC' } as never });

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

  describe('CA-2: Gestor recién autorizado comienza sin límites configurados', () => {
    it('tras solicitar y autorizar, GET /limites-uso devuelve ambos límites a null', async () => {
      const { gestorId, autorizacion } = await crearGestorAutenticado(
        'gestor-nuevo@ayto.es',
      );

      const respuesta = await consultar(autorizacion)
        .expect(HttpStatus.OK)
        .expect('Content-Type', /json/);

      expect(respuesta.body).toEqual({
        limiteDiarioMinutos: null,
        limiteSemanalMinutos: null,
      });
      const fila = await dataSource
        .getRepository(GestorEntity)
        .findOneByOrFail({ id: gestorId });
      expect(fila.limiteDiarioMinutos).toBeNull();
      expect(fila.limiteSemanalMinutos).toBeNull();
    });
  });

  describe('CA-1: Consultar límites configurados', () => {
    it('GET /limites-uso devuelve los límites actuales tras configurarlos', async () => {
      const { autorizacion } = await crearGestorAutenticado('ca1@ayto.es');
      await cambiar(
        { limiteDiarioMinutos: 120, limiteSemanalMinutos: 600 },
        autorizacion,
      ).expect(HttpStatus.OK);

      const respuesta = await consultar(autorizacion)
        .expect(HttpStatus.OK)
        .expect('Content-Type', /json/);

      expect(respuesta.body).toEqual({
        limiteDiarioMinutos: 120,
        limiteSemanalMinutos: 600,
      });
    });
  });

  describe('CA-3: Modificar límites parciales, completos, a 0, vuelta a null e idempotencia', () => {
    it('actualiza parcialmente, ambos, a 0 y de vuelta a null emitiendo LimitesGestorCambiados en outbox con secuencia > 1', async () => {
      const { gestorId, autorizacion } =
        await crearGestorAutenticado('ca3@ayto.es');

      // 1. Parcial diario
      await cambiar({ limiteDiarioMinutos: 90 }, autorizacion)
        .expect(HttpStatus.OK)
        .expect({ limiteDiarioMinutos: 90, limiteSemanalMinutos: null });

      // 2. Parcial semanal
      await cambiar({ limiteSemanalMinutos: 480 }, autorizacion)
        .expect(HttpStatus.OK)
        .expect({ limiteDiarioMinutos: 90, limiteSemanalMinutos: 480 });

      // 3. Ambos
      await cambiar(
        { limiteDiarioMinutos: 120, limiteSemanalMinutos: 600 },
        autorizacion,
      )
        .expect(HttpStatus.OK)
        .expect({ limiteDiarioMinutos: 120, limiteSemanalMinutos: 600 });

      // 4. Ambos a 0
      await cambiar(
        { limiteDiarioMinutos: 0, limiteSemanalMinutos: 0 },
        autorizacion,
      )
        .expect(HttpStatus.OK)
        .expect({ limiteDiarioMinutos: 0, limiteSemanalMinutos: 0 });

      // 5. Vuelta a null
      await cambiar(
        { limiteDiarioMinutos: null, limiteSemanalMinutos: null },
        autorizacion,
      )
        .expect(HttpStatus.OK)
        .expect({ limiteDiarioMinutos: null, limiteSemanalMinutos: null });

      const fila = await dataSource
        .getRepository(GestorEntity)
        .findOneByOrFail({ id: gestorId });
      expect(fila.limiteDiarioMinutos).toBeNull();
      expect(fila.limiteSemanalMinutos).toBeNull();

      const eventosOutbox = await filas(MensajeOutboxEntity);
      // 1 GestorAutorizado + 5 LimitesGestorCambiados
      expect(eventosOutbox).toHaveLength(6);
      const eventosLimites = eventosOutbox.filter(
        (m) => m.tipo === 'LimitesGestorCambiados',
      );
      expect(eventosLimites).toHaveLength(5);
      eventosLimites.forEach((mensaje) => {
        expect(mensaje.clave).toBe(gestorId);
        expect(mensaje.topic).toBe('usuarios.eventos');
        expect(Number(mensaje.secuencia)).toBeGreaterThan(1);
        expect(mensaje.publicadoEn).toBeNull();
      });
      expect(eventosLimites[4].payload).toMatchObject({
        tipo: 'LimitesGestorCambiados',
        datos: {
          gestorId,
          limiteDiarioMinutos: null,
          limiteSemanalMinutos: null,
        },
      });
    });

    it('PATCH sin cambios reales devuelve 200 y no crea fila extra en outbox', async () => {
      const { autorizacion } = await crearGestorAutenticado('nocambio@ayto.es');
      await cambiar(
        { limiteDiarioMinutos: 90, limiteSemanalMinutos: 300 },
        autorizacion,
      ).expect(HttpStatus.OK);
      const outboxAntes = await dataSource
        .getRepository(MensajeOutboxEntity)
        .count();

      await cambiar(
        { limiteDiarioMinutos: 90, limiteSemanalMinutos: 300 },
        autorizacion,
      )
        .expect(HttpStatus.OK)
        .expect({ limiteDiarioMinutos: 90, limiteSemanalMinutos: 300 });

      const outboxDespues = await dataSource
        .getRepository(MensajeOutboxEntity)
        .count();
      expect(outboxDespues).toBe(outboxAntes);
    });
  });

  describe('CA-4: Rechazos de validación (400 VALIDACION) sin alterar BD ni outbox', () => {
    it.each([
      ['diario negativo', { limiteDiarioMinutos: -1 }],
      ['semanal negativo', { limiteSemanalMinutos: -1 }],
      ['diario decimal 1.5', { limiteDiarioMinutos: 1.5 }],
      ['semanal decimal 0.5', { limiteSemanalMinutos: 0.5 }],
      ['string numérico "60"', { limiteDiarioMinutos: '60' }],
      ['booleano true', { limiteDiarioMinutos: true }],
      ['texto "sin limite"', { limiteSemanalMinutos: 'sin limite' }],
      ['objeto vacío {}', {}],
      ['array vacío []', []],
      ['sin cuerpo', undefined],
      [
        'gestorId no permitido en cuerpo',
        { gestorId: ID_INEXISTENTE, limiteDiarioMinutos: 60 },
      ],
    ] as const)(
      'PATCH con %s devuelve 400 VALIDACION sin alterar BD ni outbox',
      async (_caso, cuerpo) => {
        const { gestorId, autorizacion } =
          await crearGestorAutenticado('ca4@ayto.es');
        await cambiar(
          { limiteDiarioMinutos: 60, limiteSemanalMinutos: 300 },
          autorizacion,
        ).expect(HttpStatus.OK);
        const outboxAntes = await dataSource
          .getRepository(MensajeOutboxEntity)
          .count();

        const respuesta = await cambiar(cuerpo, autorizacion).expect(
          HttpStatus.BAD_REQUEST,
        );

        expect(respuesta.body).toMatchObject({ codigo: 'VALIDACION' });
        const fila = await dataSource
          .getRepository(GestorEntity)
          .findOneByOrFail({ id: gestorId });
        expect(fila.limiteDiarioMinutos).toBe(60);
        expect(fila.limiteSemanalMinutos).toBe(300);
        const outboxDespues = await dataSource
          .getRepository(MensajeOutboxEntity)
          .count();
        expect(outboxDespues).toBe(outboxAntes);
      },
    );
  });

  describe('CA-5: Aislamiento multi-tenant entre gestores', () => {
    it('gestor A y gestor B consultan y modifican únicamente sus propios límites', async () => {
      const gestorA = await crearGestorAutenticado('gestor-a@ayto.es');
      const gestorB = await crearGestorAutenticado('gestor-b@ayto.es');

      await cambiar(
        { limiteDiarioMinutos: 60, limiteSemanalMinutos: 300 },
        gestorA.autorizacion,
      ).expect(HttpStatus.OK);

      await consultar(gestorB.autorizacion)
        .expect(HttpStatus.OK)
        .expect({ limiteDiarioMinutos: null, limiteSemanalMinutos: null });

      await cambiar(
        { limiteDiarioMinutos: 150, limiteSemanalMinutos: 900 },
        gestorB.autorizacion,
      ).expect(HttpStatus.OK);

      await consultar(gestorA.autorizacion)
        .expect(HttpStatus.OK)
        .expect({ limiteDiarioMinutos: 60, limiteSemanalMinutos: 300 });
      await consultar(gestorB.autorizacion)
        .expect(HttpStatus.OK)
        .expect({ limiteDiarioMinutos: 150, limiteSemanalMinutos: 900 });
    });
  });

  describe('CA-6: Seguridad (401, 403 y 404)', () => {
    it.each([
      [
        'USUARIO',
        { sub: 'usuario-1', rol: 'USUARIO', gestorId: ID_INEXISTENTE },
      ],
      ['ADMIN', { sub: 'admin-1', rol: 'ADMIN' }],
      [
        'TRANSPORTISTA',
        {
          sub: 'transportista-1',
          rol: 'TRANSPORTISTA',
          gestorId: ID_INEXISTENTE,
        },
      ],
    ] as const)(
      'con rol %s devuelve 403 ROL_NO_PERMITIDO en GET y PATCH',
      async (_rol, contenido) => {
        const autorizacion = `Bearer ${await token(contenido)}`;

        await consultar(autorizacion)
          .expect(HttpStatus.FORBIDDEN)
          .expect((res) => {
            expect(res.body).toMatchObject({ codigo: 'ROL_NO_PERMITIDO' });
          });

        await cambiar({ limiteDiarioMinutos: 60 }, autorizacion)
          .expect(HttpStatus.FORBIDDEN)
          .expect((res) => {
            expect(res.body).toMatchObject({ codigo: 'ROL_NO_PERMITIDO' });
          });
      },
    );

    it('sin token o con token caducado devuelve 401 en GET y PATCH', async () => {
      const caducado = `Bearer ${await token(
        { sub: 'gestor-1', rol: 'GESTOR', gestorId: ID_INEXISTENTE },
        -10,
      )}`;

      await consultar().expect(HttpStatus.UNAUTHORIZED);
      await cambiar({ limiteDiarioMinutos: 60 }).expect(
        HttpStatus.UNAUTHORIZED,
      );
      await consultar(caducado).expect(HttpStatus.UNAUTHORIZED);
      await cambiar({ limiteDiarioMinutos: 60 }, caducado).expect(
        HttpStatus.UNAUTHORIZED,
      );
    });

    it('gestor inexistente con token GESTOR válido devuelve 404 GESTOR_NO_ENCONTRADO en GET y PATCH', async () => {
      const autorizacion = `Bearer ${await token({
        sub: 'gestor-inexistente',
        rol: 'GESTOR',
        gestorId: ID_INEXISTENTE,
      })}`;

      await consultar(autorizacion)
        .expect(HttpStatus.NOT_FOUND)
        .expect((res) => {
          expect(res.body).toMatchObject({ codigo: 'GESTOR_NO_ENCONTRADO' });
        });

      await cambiar({ limiteDiarioMinutos: 60 }, autorizacion)
        .expect(HttpStatus.NOT_FOUND)
        .expect((res) => {
          expect(res.body).toMatchObject({ codigo: 'GESTOR_NO_ENCONTRADO' });
        });
    });
  });
});
