import type { Migraciones } from '@app/persistencia';
import { CrearCodigosActivacion1797504634980 } from './1797504634980-CrearCodigosActivacion';
import { CrearSolicitudesAlta1797509457866 } from './1797509457866-CrearSolicitudesAlta';
import { CrearUsuarios1797877361041 } from './1797877361041-CrearUsuarios';
import { CrearOutboxUsuarios1797962400000 } from './1797962400000-CrearOutboxUsuarios';
import { CrearGestoresYCompletarUsuarios1797964840244 } from './1797964840244-CrearGestoresYCompletarUsuarios';
import { AnadirRolTransportista1798452000000 } from './1798452000000-AnadirRolTransportista';
import { AnadirLimitesUsoAGestores1798740928632 } from './1798740928632-AnadirLimitesUsoAGestores';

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
  CrearUsuarios1797877361041,
  CrearOutboxUsuarios1797962400000,
  CrearGestoresYCompletarUsuarios1797964840244,
  AnadirRolTransportista1798452000000,
  AnadirLimitesUsoAGestores1798740928632,
];
