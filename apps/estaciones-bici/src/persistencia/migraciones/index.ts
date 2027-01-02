import type { Migraciones } from '@app/persistencia';
import { CrearEventosProcesadosEstacionesBici1798244103318 } from './1798244103318-CrearEventosProcesadosEstacionesBici';
import { AsegurarOrdenOutbox1797801889663 } from './1797801889663-AsegurarOrdenOutbox';
import { CrearOutboxEstacionesBici1797797268940 } from './1797797268940-CrearOutboxEstacionesBici';
import { CrearEstacionesBici1797525001472 } from './1797525001472-CrearEstacionesBici';
import { CrearHistorialBicicletas1797584755756 } from './1797584755756-CrearHistorialBicicletas';
import { CrearDevolucionesEstacionesBici1798416000000 } from './1798416000000-CrearDevolucionesEstacionesBici';
import { CrearPlanesGestores1798884000000 } from './1798884000000-CrearPlanesGestores';

/**
 * Migraciones del servicio, en orden. Cada migración nueva se importa y se
 * añade al final de la lista.
 *
 * Van escritas una a una y no con un patrón de ficheros porque la app se
 * compila con webpack en un único `main.js`: dentro del contenedor no hay
 * carpeta de migraciones que buscar, y con un patrón no se aplicaría ninguna.
 */
export const MIGRACIONES: Migraciones = [
  CrearEstacionesBici1797525001472,
  CrearHistorialBicicletas1797584755756,
  CrearOutboxEstacionesBici1797797268940,
  AsegurarOrdenOutbox1797801889663,
  CrearEventosProcesadosEstacionesBici1798244103318,
  CrearDevolucionesEstacionesBici1798416000000,
  CrearPlanesGestores1798884000000,
];
