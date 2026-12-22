import {
  DatosPersonales,
  DatosPersonalesProps,
} from '../src/autenticacion/dominio/datos-personales';

/** Datos ficticios válidos, compartidos por las pruebas. */
export const DATOS_VALIDOS: DatosPersonalesProps = {
  nombre: 'Ana',
  apellidos: 'García López',
  telefono: '+34600000000',
  fechaNacimiento: '2000-02-29',
};

export function datosPersonalesDePrueba(): DatosPersonales {
  return DatosPersonales.create(DATOS_VALIDOS).value as DatosPersonales;
}
