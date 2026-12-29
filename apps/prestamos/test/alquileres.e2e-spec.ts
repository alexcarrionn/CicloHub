import { randomUUID } from 'node:crypto';
import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  configurarOpenApi,
  ContenidoToken,
  ErrorResponseDto,
  EMISOR_TOKEN,
  SERVICIOS,
} from '@app/contratos';
import { EventBusPort, ManejadorEventoIntegracion } from '@app/shared';
import { MensajeOutboxEntity } from '@app/persistencia';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { DataSource, IsNull } from 'typeorm';
import { AlquilerResponseDto } from '../src/alquileres/api/dto/alquiler-response.dto';
import { Reloj } from '../src/alquileres/aplicacion/reloj';
import { AlquilerEntity } from '../src/alquileres/infraestructura/alquiler.entity';
import { BicicletaAlquilableEntity } from '../src/alquileres/infraestructura/bicicleta-alquilable.entity';
import { EstadoBicicletaAlquilable } from '../src/alquileres/dominio/estado-bicicleta-alquilable';
import { LimitesUsoEntity } from '../src/alquileres/infraestructura/limites-uso.entity';
import { configurarApp } from '../src/configurar-app';
import { PrestamosModule } from '../src/prestamos.module';

const SECRETO = 'secreto-pruebas-alquileres-api-con-32-bytes';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const USUARIO_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const OTRO_USUARIO_ID = '7f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const GESTOR_USUARIO_ID = '8f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const OTRA_BICICLETA_ID = 'd67b5291-76bb-43fd-8a56-6fe32efd1649';
const AHORA = new Date('2026-12-22T11:05:00.000Z');
const TABLAS = [
  'outbox',
  'eventos_procesados',
  'limites_uso',
  'bicicletas_alquilables',
  'alquileres',
];

/** API REST de prestamos con PostgreSQL real de pruebas. */
describe('POST /alquileres (pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let jwt: JwtService;
  const manejadoresKafka = new Map<string, ManejadorEventoIntegracion>();
  const baseAnterior = process.env.DATABASE_URL;
  const secretoAnterior = process.env.JWT_SECRET;

  const busFalso: Pick<EventBusPort, 'publish' | 'subscribe'> = {
    publish: () => Promise.resolve(),
    subscribe: (nombre, manejador) => {
      manejadoresKafka.set(nombre, manejador);
      return Promise.resolve();
    },
  };

  async function token(contenido: ContenidoToken): Promise<string> {
    return jwt.signAsync(contenido, {
      secret: SECRETO,
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn: 60,
    });
  }

  async function tokenUsuario(
    usuarioId = USUARIO_ID,
    gestorId = GESTOR_ID,
    rol: ContenidoToken['rol'] = 'USUARIO',
  ): Promise<string> {
    return token({ sub: usuarioId, rol, gestorId });
  }

  async function guardarBicicleta(
    estado = EstadoBicicletaAlquilable.DISPONIBLE,
    gestorId = GESTOR_ID,
    bicicletaId = BICICLETA_ID,
  ): Promise<void> {
    await dataSource.getRepository(BicicletaAlquilableEntity).save({
      id: bicicletaId,
      gestorId,
      estado,
    });
  }

  async function fijarLimites(
    limiteDiarioMinutos: number | null,
    limiteSemanalMinutos: number | null,
  ): Promise<void> {
    await dataSource.getRepository(LimitesUsoEntity).save({
      gestorId: GESTOR_ID,
      limiteDiarioMinutos,
      limiteSemanalMinutos,
    });
  }

  async function guardarUso({
    inicio,
    duracionMinutos,
    gestorId = GESTOR_ID,
    usuarioId = USUARIO_ID,
  }: {
    inicio: Date;
    duracionMinutos: number;
    gestorId?: string;
    usuarioId?: string;
  }): Promise<void> {
    await dataSource.getRepository(AlquilerEntity).save({
      id: randomUUID(),
      bicicletaId: randomUUID(),
      gestorId,
      usuarioId,
      inicio,
      fin: new Date(inicio.getTime() + duracionMinutos * 60_000),
    });
  }

  function enviarAlquiler({
    bicicletaId = BICICLETA_ID,
    cuerpo = { bicicletaId },
    acceso,
  }: {
    bicicletaId?: string;
    cuerpo?: object;
    acceso?: string;
  } = {}) {
    const peticion = request(app.getHttpServer())
      .post('/alquileres')
      .send(cuerpo);
    if (acceso !== undefined) {
      peticion.set('Authorization', `Bearer ${acceso}`);
    }
    return peticion;
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_PRESTAMOS');
    process.env.JWT_SECRET = SECRETO;
    const modulo = await Test.createTestingModule({
      imports: [PrestamosModule],
    })
      .overrideProvider(EventBusPort)
      .useValue(busFalso)
      .overrideProvider(Reloj)
      .useValue({ ahora: () => new Date(AHORA.getTime()) })
      .compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    configurarOpenApi(app, SERVICIOS.PRESTAMOS);
    await app.init();
    dataSource = app.get(DataSource);
    jwt = app.get(JwtService);
    await comprobarBaseDePruebas(dataSource);
  });

  beforeEach(async () => {
    await vaciarTablas(dataSource, TABLAS);
  });

  afterAll(async () => {
    if (app !== undefined) {
      await app.close();
    }
    if (baseAnterior === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = baseAnterior;
    }
    if (secretoAnterior === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = secretoAnterior;
    }
  });

  it('201: crea el alquiler, guarda el evento Outbox y devuelve Location', async () => {
    await guardarBicicleta();

    const respuesta = await enviarAlquiler({
      acceso: await tokenUsuario(),
    }).expect(HttpStatus.CREATED);

    const dto = respuesta.body as AlquilerResponseDto;
    expect(dto).toMatchObject({
      bicicletaId: BICICLETA_ID,
      usuarioId: USUARIO_ID,
      inicio: AHORA.toISOString(),
      fin: null,
    });
    expect(dto.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(new URL(String(respuesta.headers.location)).pathname).toBe(
      `/alquileres/${dto.id}`,
    );

    const guardado = await dataSource
      .getRepository(AlquilerEntity)
      .findOneByOrFail({ id: dto.id, gestorId: GESTOR_ID });
    expect(guardado.fin).toBeNull();
    const outbox = await dataSource
      .getRepository(MensajeOutboxEntity)
      .findOneByOrFail({ clave: BICICLETA_ID });
    expect(outbox.tipo).toBe('BicicletaAlquilada');
    expect(outbox.payload).toMatchObject({
      datos: {
        alquilerId: dto.id,
        bicicletaId: BICICLETA_ID,
        gestorId: GESTOR_ID,
      },
    });
  });

  it('400: indica los campos requeridos y no crea filas', async () => {
    const respuesta = await enviarAlquiler({
      cuerpo: {},
      acceso: await tokenUsuario(),
    }).expect(HttpStatus.BAD_REQUEST);

    expect(respuesta.body as ErrorResponseDto).toMatchObject({
      codigo: 'VALIDACION',
      errores: [{ campo: 'bicicletaId', codigo: 'CAMPO_OBLIGATORIO' }],
    });
    expect(await dataSource.getRepository(AlquilerEntity).count()).toBe(0);
  });

  it('400: no acepta gestorId en el cuerpo ni un id de bicicleta mal formado', async () => {
    const acceso = await tokenUsuario();
    const cuerpoConGestor = await enviarAlquiler({
      cuerpo: { bicicletaId: BICICLETA_ID, gestorId: OTRO_GESTOR_ID },
      acceso,
    }).expect(HttpStatus.BAD_REQUEST);
    const idMalFormado = await enviarAlquiler({
      bicicletaId: 'bici-invalida',
      acceso,
    }).expect(HttpStatus.BAD_REQUEST);

    expect(cuerpoConGestor.body as ErrorResponseDto).toMatchObject({
      codigo: 'VALIDACION',
      errores: [{ campo: 'gestorId', codigo: 'CAMPO_NO_PERMITIDO' }],
    });
    expect(idMalFormado.body as ErrorResponseDto).toMatchObject({
      codigo: 'VALIDACION',
    });
    expect(await dataSource.getRepository(AlquilerEntity).count()).toBe(0);
  });

  it('401: exige token y 403: restringe el endpoint al rol USUARIO', async () => {
    const sinToken = await enviarAlquiler().expect(HttpStatus.UNAUTHORIZED);
    const conRolGestor = await enviarAlquiler({
      acceso: await tokenUsuario(GESTOR_USUARIO_ID, GESTOR_ID, 'GESTOR'),
    }).expect(HttpStatus.FORBIDDEN);

    expect((sinToken.body as ErrorResponseDto).codigo).toBe('NO_AUTENTICADO');
    expect((conRolGestor.body as ErrorResponseDto).codigo).toBe(
      'ROL_NO_PERMITIDO',
    );
    expect(await dataSource.getRepository(AlquilerEntity).count()).toBe(0);
  });

  it('404: no revela bicicletas inexistentes ni de otro gestor', async () => {
    await guardarBicicleta();

    const ajena = await enviarAlquiler({
      acceso: await tokenUsuario(OTRO_USUARIO_ID, OTRO_GESTOR_ID),
    }).expect(HttpStatus.NOT_FOUND);
    const inexistente = await enviarAlquiler({
      bicicletaId: '0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c',
      acceso: await tokenUsuario(),
    }).expect(HttpStatus.NOT_FOUND);

    expect((ajena.body as ErrorResponseDto).codigo).toBe(
      'BICICLETA_NO_ENCONTRADA',
    );
    expect(inexistente.body as ErrorResponseDto).toMatchObject({
      codigo: 'BICICLETA_NO_ENCONTRADA',
      mensaje: 'No existe la bicicleta',
    });
    expect(await dataSource.getRepository(AlquilerEntity).count()).toBe(0);
  });

  it.each([
    EstadoBicicletaAlquilable.ALQUILADA,
    EstadoBicicletaAlquilable.NO_DISPONIBLE,
    EstadoBicicletaAlquilable.EN_TRANSITO,
    EstadoBicicletaAlquilable.BAJA,
  ])(
    '409: rechaza una bicicleta en estado %s sin persistir',
    async (estado) => {
      await guardarBicicleta(estado);

      const respuesta = await enviarAlquiler({
        acceso: await tokenUsuario(),
      }).expect(HttpStatus.CONFLICT);

      expect(respuesta.body as ErrorResponseDto).toEqual({
        codigo: 'BICICLETA_NO_DISPONIBLE',
        mensaje: 'La bicicleta no está disponible',
      });
      expect(await dataSource.getRepository(AlquilerEntity).count()).toBe(0);
      expect(await dataSource.getRepository(MensajeOutboxEntity).count()).toBe(
        0,
      );
    },
  );

  it('409: rechaza el límite diario exacto con código y mensaje de Jira', async () => {
    await guardarBicicleta();
    await fijarLimites(60, 180);
    await guardarUso({
      inicio: new Date('2026-12-22T10:00:00.000Z'),
      duracionMinutos: 60,
    });

    const respuesta = await enviarAlquiler({
      acceso: await tokenUsuario(),
    }).expect(HttpStatus.CONFLICT);

    expect(respuesta.body as ErrorResponseDto).toEqual({
      codigo: 'LIMITE_USO_DIARIO',
      mensaje: 'Has alcanzado tu límite de uso diario',
    });
    expect(await dataSource.getRepository(AlquilerEntity).count()).toBe(1);
    expect(await dataSource.getRepository(MensajeOutboxEntity).count()).toBe(0);
  });

  it('409: aplica el límite semanal', async () => {
    await guardarBicicleta();
    await fijarLimites(240, 180);
    await guardarUso({
      inicio: new Date('2026-12-21T07:00:00.000Z'),
      duracionMinutos: 180,
    });

    const respuesta = await enviarAlquiler({
      acceso: await tokenUsuario(),
    }).expect(HttpStatus.CONFLICT);

    expect(respuesta.body as ErrorResponseDto).toEqual({
      codigo: 'LIMITE_USO_SEMANAL',
      mensaje: 'Has alcanzado tu límite de uso semanal',
    });
    expect(await dataSource.getRepository(AlquilerEntity).count()).toBe(1);
    expect(await dataSource.getRepository(MensajeOutboxEntity).count()).toBe(0);
  });

  it('con dos POST simultáneos a la misma bici, solo uno crea alquiler y Outbox', async () => {
    await guardarBicicleta();

    const [primero, segundo] = await Promise.all([
      enviarAlquiler({ acceso: await tokenUsuario() }),
      enviarAlquiler({
        acceso: await tokenUsuario(OTRO_USUARIO_ID),
      }),
    ]);

    expect([primero.status, segundo.status].sort()).toEqual([
      HttpStatus.CREATED,
      HttpStatus.CONFLICT,
    ]);
    const conflicto =
      Number(primero.status) === Number(HttpStatus.CONFLICT)
        ? primero
        : segundo;
    expect(conflicto.body as ErrorResponseDto).toEqual({
      codigo: 'BICICLETA_NO_DISPONIBLE',
      mensaje: 'La bicicleta no está disponible',
    });
    expect(
      await dataSource.getRepository(AlquilerEntity).countBy({ fin: IsNull() }),
    ).toBe(1);
    expect(
      await dataSource
        .getRepository(MensajeOutboxEntity)
        .countBy({ clave: BICICLETA_ID }),
    ).toBe(1);
  });

  describe('Un solo alquiler activo por usuario (E3-69)', () => {
    const ALQUILER_ACTIVO = {
      codigo: 'ALQUILER_ACTIVO',
      mensaje: 'Ya tienes un alquiler activo',
    };

    beforeEach(async () => {
      await guardarBicicleta();
      await guardarBicicleta(
        EstadoBicicletaAlquilable.DISPONIBLE,
        GESTOR_ID,
        OTRA_BICICLETA_ID,
      );
    });

    it('409: con un alquiler activo no puede alquilar otra bici y no se crea nada', async () => {
      const acceso = await tokenUsuario();
      await enviarAlquiler({ acceso }).expect(HttpStatus.CREATED);

      const respuesta = await enviarAlquiler({
        bicicletaId: OTRA_BICICLETA_ID,
        acceso,
      }).expect(HttpStatus.CONFLICT);

      expect(respuesta.body as ErrorResponseDto).toEqual(ALQUILER_ACTIVO);
      const guardados = await dataSource.getRepository(AlquilerEntity).find();
      expect(guardados.map(({ bicicletaId }) => bicicletaId)).toEqual([
        BICICLETA_ID,
      ]);
      expect(await dataSource.getRepository(MensajeOutboxEntity).count()).toBe(
        1,
      );
    });

    it('con dos POST simultáneos a bicis distintas, solo uno crea alquiler y Outbox', async () => {
      const acceso = await tokenUsuario();

      const respuestas = await Promise.all([
        enviarAlquiler({ acceso }),
        enviarAlquiler({ bicicletaId: OTRA_BICICLETA_ID, acceso }),
      ]);

      expect(respuestas.map(({ status }) => status).sort()).toEqual([
        HttpStatus.CREATED,
        HttpStatus.CONFLICT,
      ]);
      const conflicto = respuestas.find(
        ({ status }) => Number(status) === Number(HttpStatus.CONFLICT),
      );
      expect(conflicto?.body as ErrorResponseDto).toEqual(ALQUILER_ACTIVO);
      expect(await dataSource.getRepository(AlquilerEntity).count()).toBe(1);
      expect(await dataSource.getRepository(MensajeOutboxEntity).count()).toBe(
        1,
      );
    });
  });

  it('documenta POST /alquileres en OpenAPI', async () => {
    const respuesta = await request(app.getHttpServer())
      .get('/api-json')
      .expect(HttpStatus.OK);

    const documento = respuesta.body as {
      paths: Record<string, { post?: unknown }>;
    };
    expect(documento.paths['/alquileres']?.post).toBeDefined();
  });
});
