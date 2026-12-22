import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import {
  AllStreamResolvedEvent,
  AllStreamSubscription,
  KurrentDBClient,
  START,
  streamNameFilter,
} from '@kurrent/kurrentdb-client';
import { ProyectorIncidencias } from '../aplicacion/proyector-incidencias';
import {
  EventosIncidenciaMapper,
  PREFIJO_STREAM_INCIDENCIA,
} from './eventos-incidencia.mapper';

/** Espera antes de volver a suscribirse si la suscripción se cae. */
const ESPERA_REINTENTO_MS = 5000;

/**
 * Lleva los eventos de KurrentDB a la vista de MongoDB.
 *
 * Es una suscripción *catch-up* a `$all` filtrada por los streams
 * `incidencia-`: primero lee todos los eventos ya guardados y después se
 * queda escuchando los nuevos. Como empieza siempre desde el principio y el
 * proyector es idempotente:
 * - si el servicio se cae, al arrancar no se pierde ningún evento;
 * - para reconstruir la vista basta con vaciarla y volver a empezar
 *   (`reconstruir`).
 * Con muchos eventos convendría guardar la última posición leída; para el
 * volumen de este cuatrimestre no hace falta.
 */
@Injectable()
export class SuscripcionIncidenciasKurrentDb
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(SuscripcionIncidenciasKurrentDb.name);

  private suscripcion: AllStreamSubscription | undefined;

  private lectura: Promise<void> = Promise.resolve();

  private reintento: NodeJS.Timeout | undefined;

  private parada = false;

  constructor(
    private readonly cliente: KurrentDBClient,
    private readonly proyector: ProyectorIncidencias,
  ) {}

  /** Arranca en segundo plano: el servicio no espera a ponerse al día. */
  onApplicationBootstrap(): void {
    this.iniciar();
  }

  async onModuleDestroy(): Promise<void> {
    this.parada = true;
    await this.detener();
  }

  /** Vacía la vista y la vuelve a calcular reproduciendo todos los eventos. */
  async reconstruir(): Promise<void> {
    await this.detener();
    await this.proyector.vaciar();
    this.iniciar();
  }

  private iniciar(): void {
    const suscripcion = this.cliente.subscribeToAll({
      fromPosition: START,
      filter: streamNameFilter({ prefixes: [PREFIJO_STREAM_INCIDENCIA] }),
    });
    this.suscripcion = suscripcion;
    this.lectura = this.leer(suscripcion);
  }

  private async detener(): Promise<void> {
    clearTimeout(this.reintento);
    // Se olvida antes de cancelarla: así `leer` sabe que el final es buscado
    // y no programa un reintento.
    const { suscripcion } = this;
    this.suscripcion = undefined;
    await suscripcion?.unsubscribe();
    await this.lectura;
  }

  private async leer(suscripcion: AllStreamSubscription): Promise<void> {
    try {
      // `forEach` de un Readable de Node: espera a que termine cada
      // proyección antes de pasar al siguiente evento, así se aplican en
      // orden.
      await suscripcion.forEach(({ event }: AllStreamResolvedEvent) =>
        event
          ? this.proyector.proyectar(
              EventosIncidenciaMapper.aDominio(event.type, event.data),
            )
          : undefined,
      );
      this.reintentar(
        suscripcion,
        'La suscripción de incidencias ha terminado; se reintenta',
      );
    } catch (error) {
      this.reintentar(
        suscripcion,
        'La proyección de incidencias se ha parado; se reintenta',
        error,
      );
    }
  }

  /**
   * Cancela la suscripción caída y abre otra al cabo de un rato, tanto si ha
   * fallado como si el stream ha terminado sin error: la vista no puede
   * quedarse parada. No hace nada si la ha cancelado `detener`.
   */
  private reintentar(
    suscripcion: AllStreamSubscription,
    motivo: string,
    error?: unknown,
  ): void {
    if (this.parada || suscripcion !== this.suscripcion) {
      return;
    }
    this.logger.error(motivo, error);
    this.suscripcion = undefined;
    suscripcion
      .unsubscribe()
      .catch((errorAlCancelar: unknown) =>
        this.logger.warn(
          'No se ha podido cancelar la suscripción',
          errorAlCancelar,
        ),
      );
    this.reintento = setTimeout(() => this.iniciar(), ESPERA_REINTENTO_MS);
  }
}
