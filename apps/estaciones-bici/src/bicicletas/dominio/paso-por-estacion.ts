import { AggregateRoot, UniqueEntityID } from '@app/shared';

export interface PasoPorEstacionProps {
  bicicletaId: string;
  /** Gestor de la bici y de la estación: el histórico es suyo. */
  gestorId: string;
  /** Estación en la que se ha dejado la bici. */
  estacionId: string;
  /** Cuándo se dejó en esa estación. */
  llegadaEn: Date;
}

/**
 * Una línea del histórico de una bici: en qué estación se dejó y cuándo. Se
 * guarda al darla de alta y cada vez que se entrega en una estación (E3-132).
 */
export class PasoPorEstacion extends AggregateRoot<PasoPorEstacionProps> {
  private constructor(props: PasoPorEstacionProps, id?: UniqueEntityID) {
    super(props, id);
  }

  /** Paso nuevo, con un id nuevo. */
  static registrar(props: PasoPorEstacionProps): PasoPorEstacion {
    return new PasoPorEstacion({ ...props });
  }

  /** Reconstruye un paso guardado, con el id que ya tenía. */
  static reconstruir(
    props: PasoPorEstacionProps,
    id: UniqueEntityID,
  ): PasoPorEstacion {
    return new PasoPorEstacion({ ...props }, id);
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

  get llegadaEn(): Date {
    return this.props.llegadaEn;
  }
}
