import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  crearEventoIntegracion,
  DatosBicicletaDadaDeAlta,
  DatosEstadoBicicletaCambiado,
  DatosGestorAutorizado,
  DatosLimitesGestorCambiados,
  EVENTOS_INTEGRACION,
  SERVICIOS,
} from '@app/contratos';
import { MensajeOutboxEntity, PublicadorOutbox } from '@app/persistencia';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { DataSource, IsNull } from 'typeorm';
import { EventBusPort, ManejadorEventoIntegracion } from '@app/shared';
import { AlquilerEntity } from '../src/alquileres/infraestructura/alquiler.entity';
import { BicicletaAlquilableEntity } from '../src/alquileres/infraestructura/bicicleta-alquilable.entity';
import { EstadoBicicletaAlquilable } from '../src/alquileres/dominio/estado-bicicleta-alquilable';
import { LimitesUsoEntity } from '../src/alquileres/infraestructura/limites-uso.entity';
import { ServicioAlquileres } from '../src/alquileres/aplicacion/servicio-alquileres';
import { Reloj } from '../src/alquileres/aplicacion/reloj';
import { TransaccionAlquileres } from '../src/alquileres/aplicacion/transaccion-alquileres';
import { EventoProcesadoEntity } from '../src/alquileres/infraestructura/evento-procesado.entity';
import { Alquiler } from '../src/alquileres/dominio/alquiler';
import { AlquilerActivoError } from '../src/alquileres/dominio/errores/alquiler-activo.error';
import { BicicletaNoDisponibleError } from '../src/alquileres/dominio/errores/bicicleta-no-disponible.error';
import { LimiteUsoDiarioSuperadoError } from '../src/alquileres/dominio/errores/limite-uso-diario-superado.error';
import { PrestamosModule } from '../src/prestamos.module';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const USUARIO_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const OTRO_USUARIO_ID = '7f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const AHORA = new Date('2026-12-22T11:05:00.000Z');
const SECRETO_JWT_PRUEBAS = 'secreto-pruebas-alquileres-largo-32-bytes';
const TABLAS = [
  'outbox',
  'eventos_procesados',
  'limites_uso',
  'bicicletas_alquilables',
  'alquileres',
];
const RESTRICCION_OUTBOX_PRUEBA = 'CK_prueba_rechaza_outbox_alquiler';

/**
 * Persistencia y concurrencia contra PostgreSQL real. Requiere la base
 * `prestamos_test` de postgres-pruebas y su URL en DATABASE_URL_PRESTAMOS.
 */
describe('Persistencia de alquileres (pruebas backend)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let servicio: ServicioAlquileres;
  let transaccion: TransaccionAlquileres;
  const manejadores = new Map<string, ManejadorEventoIntegracion>();
  const gruposPorEvento = new Map<string, string>();
  const baseAnterior = process.env.DATABASE_URL;
  const secretoAnterior = process.env.JWT_SECRET;

  const busFalso: Pick<EventBusPort, 'publish' | 'subscribe'> = {
    publish: () => Promise.resolve(),
    subscribe: (nombre, manejador, consumidor) => {
      manejadores.set(nombre, manejador);
      gruposPorEvento.set(nombre, consumidor);
      return Promise.resolve();
    },
  };

  async function guardarBicicleta(gestorId = GESTOR_ID): Promise<void> {
    await dataSource.getRepository(BicicletaAlquilableEntity).save({
      id: BICICLETA_ID,
      gestorId,
      estado: EstadoBicicletaAlquilable.DISPONIBLE,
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

  async function guardarAlquilerFinalizado({
    gestorId = GESTOR_ID,
    usuarioId = USUARIO_ID,
    inicio,
    duracionMinutos,
  }: {
    gestorId?: string;
    usuarioId?: string;
    inicio: Date;
    duracionMinutos: number;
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

  const alquilar = (usuarioId = USUARIO_ID) =>
    servicio.alquilar({
      bicicletaId: BICICLETA_ID,
      gestorId: GESTOR_ID,
      usuarioId,
    });

  async function entregarEvento(tipo: string, payload: unknown): Promise<void> {
    const manejador = manejadores.get(tipo);
    if (manejador === undefined) {
      throw new Error(`No hay suscriptor registrado para ${tipo}`);
    }
    await manejador(payload);
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_PRESTAMOS');
    process.env.JWT_SECRET = SECRETO_JWT_PRUEBAS;
    const modulo = await Test.createTestingModule({
      imports: [PrestamosModule],
    })
      .overrideProvider(EventBusPort)
      .useValue(busFalso)
      .overrideProvider(Reloj)
      .useValue({ ahora: () => new Date(AHORA.getTime()) })
      .compile();
    app = modulo.createNestApplication();
    await app.init();
    dataSource = app.get(DataSource);
    await comprobarBaseDePruebas(dataSource);
    servicio = app.get(ServicioAlquileres);
    transaccion = app.get(TransaccionAlquileres);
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

  it('suscribe los cuatro eventos de proyección con el grupo prestamos', () => {
    expect([...manejadores.keys()].sort()).toEqual(
      [
        EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
        EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
        EVENTOS_INTEGRACION.GESTOR_AUTORIZADO,
        EVENTOS_INTEGRACION.LIMITES_GESTOR_CAMBIADOS,
      ].sort(),
    );
    expect(gruposPorEvento.size).toBe(manejadores.size);
    expect(
      [...gruposPorEvento.values()].every(
        (grupo) => grupo === SERVICIOS.PRESTAMOS,
      ),
    ).toBe(true);
  });

  it('solo permite crear un alquiler cuando dos usuarios compiten por la misma bici', async () => {
    await guardarBicicleta();

    const resultados = await Promise.all([
      alquilar(),
      alquilar(OTRO_USUARIO_ID),
    ]);

    expect(resultados.filter((resultado) => resultado.isRight())).toHaveLength(
      1,
    );
    const rechazo = resultados.find((resultado) => resultado.isLeft());
    expect(rechazo?.value).toBeInstanceOf(BicicletaNoDisponibleError);
    expect(
      await dataSource.getRepository(AlquilerEntity).countBy({ fin: IsNull() }),
    ).toBe(1);
    const mensajes = await dataSource
      .getRepository(MensajeOutboxEntity)
      .findBy({ clave: BICICLETA_ID });
    expect(mensajes).toHaveLength(1);
    expect(mensajes[0].tipo).toBe('BicicletaAlquilada');
    expect(mensajes[0].payload).toMatchObject({
      datos: { bicicletaId: BICICLETA_ID },
    });
  });

  it('el índice por usuario rechaza el segundo alquiler abierto aunque no pase por el servicio', async () => {
    const guardarAbierto = (bicicletaId: string) =>
      transaccion.ejecutar(({ alquileres }) => {
        const alquiler = Alquiler.iniciar({
          bicicletaId,
          usuarioId: USUARIO_ID,
          gestorId: GESTOR_ID,
          inicio: AHORA,
        }).value as Alquiler;
        return alquileres.guardar(alquiler);
      });

    const resultados = await Promise.all([
      guardarAbierto(randomUUID()),
      guardarAbierto(randomUUID()),
    ]);

    const rechazados = resultados.filter((resultado) => resultado.isLeft());
    expect(rechazados).toHaveLength(1);
    expect(rechazados[0].value).toBeInstanceOf(AlquilerActivoError);
    expect(await dataSource.getRepository(AlquilerEntity).count()).toBe(1);
  });

  it('el publicador Outbox publica BicicletaAlquilada y marca tras el ACK', async () => {
    await guardarBicicleta();
    const resultado = await servicio.alquilar({
      bicicletaId: BICICLETA_ID,
      gestorId: GESTOR_ID,
      usuarioId: USUARIO_ID,
    });
    expect(resultado.isRight()).toBe(true);
    const alquilerId = (resultado.value as { id: { value: string } }).id.value;
    const publicar = jest.fn().mockResolvedValue(undefined);
    const publicador = new PublicadorOutbox(
      dataSource.getRepository(MensajeOutboxEntity),
      { publish: publicar } as unknown as EventBusPort,
    );

    await publicador.publicarPendientes();

    expect(publicar).toHaveBeenCalledTimes(1);
    const mensaje = await dataSource
      .getRepository(MensajeOutboxEntity)
      .findOneByOrFail({ tipo: EVENTOS_INTEGRACION.BICICLETA_ALQUILADA });
    expect(publicar).toHaveBeenCalledWith(
      EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
      mensaje.payload,
      BICICLETA_ID,
    );
    expect(mensaje.payload).toMatchObject({
      tipo: EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
      datos: {
        alquilerId,
        bicicletaId: BICICLETA_ID,
        usuarioId: USUARIO_ID,
        gestorId: GESTOR_ID,
      },
    });
    expect(mensaje.publicadoEn).toBeInstanceOf(Date);
  });

  it('filtra el uso por gestor y usuario, y rechaza el límite diario exacto', async () => {
    await guardarBicicleta();
    await fijarLimites(60, 180);
    await guardarAlquilerFinalizado({
      inicio: new Date('2026-12-22T10:00:00.000Z'),
      duracionMinutos: 60,
      gestorId: OTRO_GESTOR_ID,
    });
    await guardarAlquilerFinalizado({
      inicio: new Date('2026-12-22T10:00:00.000Z'),
      duracionMinutos: 60,
      usuarioId: OTRO_USUARIO_ID,
    });

    const resultado = await alquilar();

    expect(resultado.isRight()).toBe(true);
    expect(await dataSource.getRepository(AlquilerEntity).count()).toBe(3);

    // Se cierra para que el segundo intento llegue a comprobar el límite.
    await dataSource
      .getRepository(AlquilerEntity)
      .update({ fin: IsNull() }, { fin: () => '"fecha_inicio"' });

    await dataSource.getRepository(AlquilerEntity).save({
      id: randomUUID(),
      bicicletaId: randomUUID(),
      gestorId: GESTOR_ID,
      usuarioId: USUARIO_ID,
      inicio: new Date('2026-12-22T10:00:00.000Z'),
      fin: new Date('2026-12-22T11:00:00.000Z'),
    });

    const bloqueado = await alquilar();

    expect(bloqueado.isLeft()).toBe(true);
    expect(bloqueado.value).toBeInstanceOf(LimiteUsoDiarioSuperadoError);
    expect(await dataSource.getRepository(AlquilerEntity).count()).toBe(4);
  });

  it('revierte alquiler y Outbox si falla el insert del evento', async () => {
    await guardarBicicleta();
    await dataSource.query(
      `ALTER TABLE "outbox" ADD CONSTRAINT "${RESTRICCION_OUTBOX_PRUEBA}" CHECK ("tipo" <> 'BicicletaAlquilada')`,
    );

    try {
      await expect(alquilar()).rejects.toThrow();
      expect(await dataSource.getRepository(AlquilerEntity).count()).toBe(0);
      expect(await dataSource.getRepository(MensajeOutboxEntity).count()).toBe(
        0,
      );
    } finally {
      await dataSource.query(
        `ALTER TABLE "outbox" DROP CONSTRAINT IF EXISTS "${RESTRICCION_OUTBOX_PRUEBA}"`,
      );
    }
  });

  it('registra cada idEvento una sola vez dentro de la transacción', async () => {
    const idEvento = randomUUID();
    const resultados = await transaccion.ejecutar(
      async ({ eventosProcesados }) =>
        Promise.all([
          eventosProcesados.registrar({
            idEvento,
            tipo: 'BicicletaDadaDeAlta',
          }),
          eventosProcesados.registrar({
            idEvento,
            tipo: 'BicicletaDadaDeAlta',
          }),
        ]),
    );

    expect(resultados.sort()).toEqual([false, true]);
    expect(await dataSource.getRepository(EventoProcesadoEntity).count()).toBe(
      1,
    );
  });

  it('proyecta BicicletaDadaDeAlta una vez aunque se reciba repetido', async () => {
    const evento = crearEventoIntegracion<DatosBicicletaDadaDeAlta>({
      tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
      ocurridoEn: AHORA,
      datos: { bicicletaId: BICICLETA_ID, gestorId: GESTOR_ID },
    });

    await entregarEvento(EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA, evento);
    await entregarEvento(EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA, evento);

    const bicicleta = await dataSource
      .getRepository(BicicletaAlquilableEntity)
      .findOneByOrFail({ id: BICICLETA_ID, gestorId: GESTOR_ID });
    expect(bicicleta.estado).toBe(EstadoBicicletaAlquilable.DISPONIBLE);
    expect(await dataSource.getRepository(EventoProcesadoEntity).count()).toBe(
      1,
    );
  });

  it('aplica EstadoBicicletaCambiado y no reaplica un idEvento repetido', async () => {
    const alta = crearEventoIntegracion<DatosBicicletaDadaDeAlta>({
      tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
      ocurridoEn: AHORA,
      datos: { bicicletaId: BICICLETA_ID, gestorId: GESTOR_ID },
    });
    await entregarEvento(EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA, alta);

    const cambio = crearEventoIntegracion<DatosEstadoBicicletaCambiado>({
      tipo: EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
      ocurridoEn: AHORA,
      datos: {
        bicicletaId: BICICLETA_ID,
        gestorId: GESTOR_ID,
        estadoAnterior: 'DISPONIBLE',
        estadoNuevo: 'ALQUILADA',
      },
    });
    await entregarEvento(EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO, cambio);
    await entregarEvento(EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO, {
      ...cambio,
      datos: { ...cambio.datos, estadoNuevo: 'DISPONIBLE' },
    });

    const bicicleta = await dataSource
      .getRepository(BicicletaAlquilableEntity)
      .findOneByOrFail({ id: BICICLETA_ID, gestorId: GESTOR_ID });
    expect(bicicleta.estado).toBe(EstadoBicicletaAlquilable.ALQUILADA);
    expect(await dataSource.getRepository(EventoProcesadoEntity).count()).toBe(
      2,
    );
  });

  it('inicia un gestor sin límites y proyecta LimitesGestorCambiados idempotentemente', async () => {
    const autorizado = crearEventoIntegracion<DatosGestorAutorizado>({
      tipo: EVENTOS_INTEGRACION.GESTOR_AUTORIZADO,
      ocurridoEn: AHORA,
      datos: { gestorId: GESTOR_ID, plan: 'PREMIUM' },
    });
    await entregarEvento(EVENTOS_INTEGRACION.GESTOR_AUTORIZADO, autorizado);
    const inicial = await dataSource
      .getRepository(LimitesUsoEntity)
      .findOneByOrFail({ gestorId: GESTOR_ID });
    expect(inicial).toMatchObject({
      limiteDiarioMinutos: null,
      limiteSemanalMinutos: null,
    });

    const cambiados = crearEventoIntegracion<DatosLimitesGestorCambiados>({
      tipo: EVENTOS_INTEGRACION.LIMITES_GESTOR_CAMBIADOS,
      ocurridoEn: AHORA,
      datos: {
        gestorId: GESTOR_ID,
        limiteDiarioMinutos: 60,
        limiteSemanalMinutos: 180,
      },
    });
    await entregarEvento(
      EVENTOS_INTEGRACION.LIMITES_GESTOR_CAMBIADOS,
      cambiados,
    );
    await entregarEvento(EVENTOS_INTEGRACION.LIMITES_GESTOR_CAMBIADOS, {
      ...cambiados,
      datos: {
        ...cambiados.datos,
        limiteDiarioMinutos: 5,
        limiteSemanalMinutos: 10,
      },
    });

    const limites = await dataSource
      .getRepository(LimitesUsoEntity)
      .findOneByOrFail({ gestorId: GESTOR_ID });
    expect(limites).toMatchObject({
      limiteDiarioMinutos: 60,
      limiteSemanalMinutos: 180,
    });
    expect(await dataSource.getRepository(EventoProcesadoEntity).count()).toBe(
      2,
    );
  });

  it('no confirma un cambio de estado si la copia local de la bici no existe', async () => {
    const cambio = crearEventoIntegracion<DatosEstadoBicicletaCambiado>({
      tipo: EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
      ocurridoEn: AHORA,
      datos: {
        bicicletaId: BICICLETA_ID,
        gestorId: GESTOR_ID,
        estadoAnterior: 'DISPONIBLE',
        estadoNuevo: 'ALQUILADA',
      },
    });

    await expect(
      entregarEvento(EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO, cambio),
    ).rejects.toThrow('No se encontró la bicicleta en la proyección local');
    expect(await dataSource.getRepository(EventoProcesadoEntity).count()).toBe(
      0,
    );
  });
});
