import { AggregateRoot, UniqueEntityID } from '@app/shared';

/**
 * APLICADA: este intento ancló la bici. ANULADA: llegó `LiberarAnclaje` para
 * él; si la petición de ocupar llega después, se rechaza.
 */
export enum EstadoDevolucion {
  APLICADA = 'APLICADA',
  ANULADA = 'ANULADA',
}

export interface DevolucionProps {
  bicicletaId: string;
  gestorId: string;
  estacionId: string;
  /** Paso del histórico que guardó este intento, para borrarlo si se anula. */
  pasoId: string | null;
  estado: EstadoDevolucion;
}

export type DatosDevolucion = Pick<
  DevolucionProps,
  'bicicletaId' | 'gestorId' | 'estacionId'
>;

/**
 * Un intento de devolver una bici (E3-72), con el id que manda prestamos.
 * Sirve para que la compensación `LiberarAnclaje` deshaga solo lo que hizo su
 * intento: un reintento del usuario tiene otro id y no se toca.
 */
export class Devolucion extends AggregateRoot<DevolucionProps> {
  private constructor(props: DevolucionProps, id: UniqueEntityID) {
    super(props, id);
  }

  /** El intento ha anclado la bici y ha guardado este paso del histórico. */
  static aplicada(
    intentoId: string,
    datos: DatosDevolucion,
    pasoId: string,
  ): Devolucion {
    return new Devolucion(
      { ...datos, pasoId, estado: EstadoDevolucion.APLICADA },
      UniqueEntityID.create(intentoId),
    );
  }

  /**
   * La compensación ha llegado antes que la petición de ocupar (o la petición
   * no llegó nunca). Se guarda para rechazarla si aparece después.
   */
  static anuladaSinAplicar(
    intentoId: string,
    datos: DatosDevolucion,
  ): Devolucion {
    return new Devolucion(
      { ...datos, pasoId: null, estado: EstadoDevolucion.ANULADA },
      UniqueEntityID.create(intentoId),
    );
  }

  static reconstruir(props: DevolucionProps, id: UniqueEntityID): Devolucion {
    return new Devolucion({ ...props }, id);
  }

  get bicicletaId(): string {
    return this.props.bicicletaId;
  }

  get gestorId(): string {
    return this.props.gestorId;
  }

  get estacionId(): string {
    return this.props.estacionId;
  }

  get pasoId(): string | null {
    return this.props.pasoId;
  }

  get estado(): EstadoDevolucion {
    return this.props.estado;
  }

  estaAplicada(): boolean {
    return this.props.estado === EstadoDevolucion.APLICADA;
  }

  /** La compensación ha deshecho este intento. */
  anular(): void {
    this.props.estado = EstadoDevolucion.ANULADA;
  }
}
