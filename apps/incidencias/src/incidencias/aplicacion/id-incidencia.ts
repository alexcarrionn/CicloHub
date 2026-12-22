import { UniqueEntityID } from '@app/shared';
import { v5 as uuidv5 } from 'uuid';

/**
 * Espacio de nombres de los UUID v5 de incidencias. Es un UUID fijo: si
 * cambiara, la misma avería daría otro id y se podría duplicar la incidencia.
 */
const ESPACIO_INCIDENCIAS = '2b0f1f3e-6c1d-4a8e-9b57-3f0c8d2e7a41';

/**
 * Id de la incidencia que abre una avería, calculado a partir del id del
 * evento `AveriaReportada`.
 *
 * Kafka entrega cada evento al menos una vez, así que el mismo evento puede
 * llegar dos veces. Un UUID v5 es determinista (como un hash): el mismo
 * `idEvento` da siempre el mismo id de incidencia, y el almacén de eventos
 * rechaza crear dos veces el mismo stream. Así no hace falta guardar aparte
 * la lista de eventos ya procesados.
 */
export function idIncidenciaDeAveria(idEventoAveria: string): UniqueEntityID {
  return UniqueEntityID.create(uuidv5(idEventoAveria, ESPACIO_INCIDENCIAS));
}
