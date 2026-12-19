import { Either, left, right, ValueObject } from '@app/shared';
import { Coordenadas } from './coordenadas';
import { CoordenadasNoValidasError } from './errores/coordenadas-no-validas.error';
import { DireccionNoValidaError } from './errores/direccion-no-valida.error';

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
  private constructor(
    props: UbicacionProps,
    private readonly posicion: Coordenadas,
  ) {
    super(props);
  }

  static create(
    props: UbicacionProps,
  ): Either<DireccionNoValidaError | CoordenadasNoValidasError, Ubicacion> {
    // Primero normalizamos
    const nombre = props.nombre.trim();
    const codigoPostal = props.codigoPostal.trim();

    if (nombre === '' || codigoPostal === '') {
      return left(DireccionNoValidaError.create());
    }
    const coordenadas = Coordenadas.create({
      latitud: props.latitud,
      longitud: props.longitud,
    });
    if (coordenadas.isLeft()) {
      return left(CoordenadasNoValidasError.create());
    }

    return right(
      new Ubicacion(
        {
          nombre,
          codigoPostal,
          latitud: props.latitud,
          longitud: props.longitud,
        },
        coordenadas.value,
      ),
    );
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

  get coordenadas(): Coordenadas {
    return this.posicion;
  }

  /** Devuelve la distancia en metros */
  distanciaEnMetros(otra: Ubicacion): number {
    return this.posicion.distanciaEnMetros(otra.posicion);
  }
}
