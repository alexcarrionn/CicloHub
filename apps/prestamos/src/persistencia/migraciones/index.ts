import type { Migraciones } from '@app/persistencia';
import { CrearPersistenciaAlquileres1798240817978 } from './1798240817978-CrearPersistenciaAlquileres';
import { AnadirDevolucionAlquileres1798329600000 } from './1798329600000-AnadirDevolucionAlquileres';
import { AnadirAlquilerActivoUnicoPorUsuario1798502400000 } from './1798502400000-AnadirAlquilerActivoUnicoPorUsuario';

/**
 * Migraciones del servicio, en orden. Cada migración nueva se importa y se
 * añade al final de la lista.
 *
 * Van escritas una a una y no con un patrón de ficheros porque la app se
 * compila con webpack en un único `main.js`: dentro del contenedor no hay
 * carpeta de migraciones que buscar, y con un patrón no se aplicaría ninguna.
 */
export const MIGRACIONES: Migraciones = [
  CrearPersistenciaAlquileres1798240817978,
  AnadirDevolucionAlquileres1798329600000,
  AnadirAlquilerActivoUnicoPorUsuario1798502400000,
];
