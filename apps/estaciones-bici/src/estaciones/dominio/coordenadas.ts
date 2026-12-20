import { Either, left, right, ValueObject } from '@app/shared';
import { CoordenadasNoValidasError } from './errores/coordenadas-no-validas.error';

const LATITUD_MAXIMA = 90;
const LONGITUD_MAXIMA = 180;
const RADIO_TIERRA_METROS = 6_371_000;

export interface CoordenadasProps {
  latitud: number;
  longitud: number;
}

/** Coordenadas geográficas validadas, sin asociarlas a una dirección. */
export class Coordenadas extends ValueObject<CoordenadasProps> {
  private constructor(props: CoordenadasProps) {
    super(props);
  }

  static create(
    props: CoordenadasProps,
  ): Either<CoordenadasNoValidasError, Coordenadas> {
    if (
      !Coordenadas.estaEnRango(props.latitud, LATITUD_MAXIMA) ||
      !Coordenadas.estaEnRango(props.longitud, LONGITUD_MAXIMA)
    ) {
      return left(CoordenadasNoValidasError.create());
    }

    return right(new Coordenadas(props));
  }

  get latitud(): number {
    return this.props.latitud;
  }

  get longitud(): number {
    return this.props.longitud;
  }

  /** Distancia ortodrómica entre dos puntos, calculada con Haversine. */
  distanciaEnMetros(otra: Coordenadas): number {
    const latitud = Coordenadas.aRadianes(this.latitud);
    const otraLatitud = Coordenadas.aRadianes(otra.latitud);
    const diferenciaLatitud = otraLatitud - latitud;
    const diferenciaLongitud = Coordenadas.aRadianes(
      otra.longitud - this.longitud,
    );
    const haversine =
      Math.sin(diferenciaLatitud / 2) ** 2 +
      Math.cos(latitud) *
        Math.cos(otraLatitud) *
        Math.sin(diferenciaLongitud / 2) ** 2;

    return 2 * RADIO_TIERRA_METROS * Math.asin(Math.sqrt(haversine));
  }

  private static aRadianes(grados: number): number {
    return (grados * Math.PI) / 180;
  }

  /** NaN también queda rechazado porque la comparación devuelve false. */
  private static estaEnRango(grados: number, maximo: number): boolean {
    return Number.isFinite(grados) && Math.abs(grados) <= maximo;
  }
}
