import type { Migraciones } from '@app/persistencia';
import { CrearCodigosActivacion1797504634980 } from './1797504634980-CrearCodigosActivacion';
import { CrearSolicitudesAlta1797509457866 } from './1797509457866-CrearSolicitudesAlta';
import { CrearUsuariosYGestores1797848430221 } from './1797848430221-CrearUsuariosYGestores';
import { CrearOutboxUsuarios1797849238610 } from './1797849238610-CrearOutboxUsuarios';

/**
 * Migraciones del servicio, en orden. Cada migración nueva se importa y se
 * añade al final de la lista.
 *
 * Van escritas una a una y no con un patrón de ficheros porque la app se
 * compila con webpack en un único `main.js`: dentro del contenedor no hay
 * carpeta de migraciones que buscar, y con un patrón no se aplicaría ninguna.
 */
export const MIGRACIONES: Migraciones = [
  CrearCodigosActivacion1797504634980,
  CrearSolicitudesAlta1797509457866,
  CrearUsuariosYGestores1797848430221,
  CrearOutboxUsuarios1797849238610,
];
