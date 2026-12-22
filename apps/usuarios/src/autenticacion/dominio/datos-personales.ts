import { Either, left, right, ValueObject } from '@app/shared';
import { DatoPersonalNoValidoError } from './errores/dato-personal-no-valido.error';

/** Prefijo internacional obligatorio (de 1 a 3 cifras) y 9 cifras de número. También lo usa la solicitud de alta del gestor */
export const FORMATO_TELEFONO = /^\+\d{1,3}\d{9}$/;

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Primer día de nacimiento que se acepta. Nadie vivo ha nacido antes, y sin
 * este límite el año 0000 pasaría la validación, pero PostgreSQL no lo acepta
 * y respondería con un 500.
 */
export const FECHA_NACIMIENTO_MINIMA = '1900-01-01';

export interface DatosPersonalesProps {
  nombre: string;
  apellidos: string;
  telefono: string;
  /**
   * Día de nacimiento, con formato AAAA-MM-DD. Es un texto y no un `Date`
   * porque no tiene hora: con un `Date` podría cambiar de día según la zona.
   */
  fechaNacimiento: string;
}

/** Datos personales que el enunciado pide en el alta de un usuario. */
export class DatosPersonales extends ValueObject<DatosPersonalesProps> {
  private constructor(props: DatosPersonalesProps) {
    super(props);
  }

  static create(
    props: DatosPersonalesProps,
  ): Either<DatoPersonalNoValidoError, DatosPersonales> {
    // Primero normalizamos
    const nombre = props.nombre.trim();
    const apellidos = props.apellidos.trim();
    const telefono = props.telefono.replace(/\s/g, '');
    const { fechaNacimiento } = props;

    if (nombre === '') {
      return left(DatoPersonalNoValidoError.create('nombre'));
    }
    if (apellidos === '') {
      return left(DatoPersonalNoValidoError.create('apellidos'));
    }
    if (!FORMATO_TELEFONO.test(telefono)) {
      return left(DatoPersonalNoValidoError.create('telefono'));
    }
    if (
      !DatosPersonales.esFechaReal(fechaNacimiento) ||
      fechaNacimiento < FECHA_NACIMIENTO_MINIMA
    ) {
      return left(DatoPersonalNoValidoError.create('fechaNacimiento'));
    }

    return right(
      new DatosPersonales({ nombre, apellidos, telefono, fechaNacimiento }),
    );
  }

  get nombre(): string {
    return this.props.nombre;
  }

  get apellidos(): string {
    return this.props.apellidos;
  }

  get telefono(): string {
    return this.props.telefono;
  }

  get fechaNacimiento(): string {
    return this.props.fechaNacimiento;
  }

  /** Tiene el formato y existe en el calendario: el 30 de febrero, no. */
  private static esFechaReal(texto: string): boolean {
    if (!FORMATO_FECHA.test(texto)) {
      return false;
    }
    const fecha = new Date(`${texto}T00:00:00Z`);
    return (
      !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(texto)
    );
  }
}
