import { Entity, UniqueEntityID } from '@app/shared';
import { EstadoBicicletaAlquilable } from './estado-bicicleta-alquilable';

export interface BicicletaAlquilableProps {
  gestorId: string;
  estado: EstadoBicicletaAlquilable;
}

/** Copia mínima de una bicicleta recibida desde estaciones-bici. */
export class BicicletaAlquilable extends Entity<BicicletaAlquilableProps> {
  private constructor(props: BicicletaAlquilableProps, id: UniqueEntityID) {
    super(props, id);
  }

  /** Reconstruye la proyección sin registrar un evento de dominio. */
  static reconstruir(
    props: BicicletaAlquilableProps,
    id: UniqueEntityID,
  ): BicicletaAlquilable {
    return new BicicletaAlquilable({ ...props }, id);
  }

  get gestorId(): string {
    return this.props.gestorId;
  }

  get estado(): EstadoBicicletaAlquilable {
    return this.props.estado;
  }

  /** Solo una bicicleta DISPONIBLE puede iniciar un alquiler. */
  estaDisponible(): boolean {
    return this.props.estado === EstadoBicicletaAlquilable.DISPONIBLE;
  }

  /** Aplica el estado recibido desde la fuente de verdad estaciones-bici. */
  cambiarEstado(estado: EstadoBicicletaAlquilable): void {
    this.props.estado = estado;
  }
}
