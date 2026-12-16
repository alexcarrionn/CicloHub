import { Either, left, right, ValueObject } from '@app/shared';
import { CoordenadasNoValidasError } from './errores/coordenadas-no-validas.error';
import { DireccionNoValidaError } from './errores/direccion-no-valida.error';

/** En grados. La mínima es la misma en negativo. */
const LATITUD_MAXIMA = 90;
const LONGITUD_MAXIMA = 180;

const RADIO_TIERRA_METROS = 6_371_000;

function aRadianes(grados: number): number {
  return (grados * Math.PI) / 180;
}

export interface UbicacionProps {
  /** Nombre de la calle o plaza en la que se encuentra */
  nombre: string;
  /** Código postal */
  codigoPostal: string;
  /** Latitud, en grados */
  latitud: number;
  /** Longitud, en grados */
  longitud: number;
}

/** Ubicación de la estación que da de alta el GESTOR. */
export class Ubicacion extends ValueObject<UbicacionProps> {
  private constructor(props: UbicacionProps) {
    super(props);
  }

  static create(
    props: UbicacionProps,
  ): Either<DireccionNoValidaError | CoordenadasNoValidasError, Ubicacion> {
    // Primero normalizamos
    const nombre = props.nombre.trim();
    const codigoPostal = props.codigoPostal.trim();
    const { latitud, longitud } = props;

    if (nombre === '' || codigoPostal === '') {
      return left(DireccionNoValidaError.create());
    }
    if (
      !Ubicacion.estaEnRango(latitud, LATITUD_MAXIMA) ||
      !Ubicacion.estaEnRango(longitud, LONGITUD_MAXIMA)
    ) {
      return left(CoordenadasNoValidasError.create());
    }

    return right(new Ubicacion({ nombre, codigoPostal, latitud, longitud }));
  }

  get nombre(): string {
    return this.props.nombre;
  }

  get codigoPostal(): string {
    return this.props.codigoPostal;
  }

  get latitud(): number {
    return this.props.latitud;
  }

  get longitud(): number {
    return this.props.longitud;
  }

  /** Devuelve la distancia en metros */
  distanciaEnMetros(otra: Ubicacion): number {
    // Pasamos a radianes la latitud y la longitud
    const latitud = aRadianes(this.latitud);
    const otraLatitud = aRadianes(otra.latitud);
    const diferenciaLatitud = otraLatitud - latitud;
    const diferenciaLongitud = aRadianes(otra.longitud - this.longitud);

    // Utilizamos la fórmula de Haversine
    const haversine =
      Math.sin(diferenciaLatitud / 2) ** 2 +
      Math.cos(latitud) *
        Math.cos(otraLatitud) *
        Math.sin(diferenciaLongitud / 2) ** 2;
    return 2 * RADIO_TIERRA_METROS * Math.asin(Math.sqrt(haversine));
  }

  /** Con `NaN` la comparación da `false`, así que también queda rechazado. */
  private static estaEnRango(grados: number, maximo: number): boolean {
    return Math.abs(grados) <= maximo;
  }
}
