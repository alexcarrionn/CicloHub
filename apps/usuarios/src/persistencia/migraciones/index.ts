import type { Migraciones } from '@app/persistencia';
import { CrearSolicitudesAlta1797509457866 } from './1797509457866-CrearSolicitudesAlta';

/**
 * Migraciones del servicio, en orden. Cada migración nueva se importa y se
 * añade al final de la lista.
 *
 * Van escritas una a una y no con un patrón de ficheros porque la app se
 * compila con webpack en un único `main.js`: dentro del contenedor no hay
 * carpeta de migraciones que buscar, y con un patrón no se aplicaría ninguna.
 */
export const MIGRACIONES: Migraciones = [CrearSolicitudesAlta1797509457866];
