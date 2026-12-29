import { EVENTOS_INTEGRACION, type DatosEstacionLlena } from '@app/contratos';
import { EstacionLlenaRecibida } from '../aplicacion/servicio-incidencias';
import { leerSobre } from './sobre-evento.mapper';

const CAMPOS_TEXTO: (keyof DatosEstacionLlena)[] = [
  'estacionId',
  'gestorId',
  'bicicletaId',
  'usuarioId',
];

/**
 * Traduce el mensaje de Kafka `EstacionLlena` a lo que entiende la capa de
 * aplicación. Si no cumple el contrato, `leerSobre` lanza un error y el bus
 * acaba dejando el mensaje en la DLQ.
 */
export function aEstacionLlenaRecibida(
  payload: unknown,
): EstacionLlenaRecibida {
  const { idEvento, ocurridoEn, datos } = leerSobre<DatosEstacionLlena>(
    payload,
    EVENTOS_INTEGRACION.ESTACION_LLENA,
    CAMPOS_TEXTO,
  );
  return {
    idEvento,
    ocurridoEn,
    datos: {
      gestorId: datos.gestorId,
      bicicletaId: datos.bicicletaId,
      estacionId: datos.estacionId,
      usuarioId: datos.usuarioId,
    },
  };
}
