import { EVENTOS_INTEGRACION, type DatosAveriaReportada } from '@app/contratos';
import { AveriaRecibida } from '../aplicacion/servicio-incidencias';
import { leerSobre } from './sobre-evento.mapper';

const CAMPOS_TEXTO: (keyof DatosAveriaReportada)[] = [
  'alquilerId',
  'bicicletaId',
  'estacionId',
  'usuarioId',
  'gestorId',
  'descripcion',
];

/**
 * Traduce el mensaje de Kafka `AveriaReportada` a lo que entiende la capa de
 * aplicación.
 *
 * Lo que llega del bus es `unknown` (JSON de otro servicio), así que se
 * comprueba la forma antes de usarlo, como un `instanceof` en Java. Si no
 * tiene la forma del contrato se lanza un error: el bus lo reintenta y, al
 * agotar los intentos, lo deja en la DLQ para revisarlo.
 */
export function aAveriaRecibida(payload: unknown): AveriaRecibida {
  const { idEvento, ocurridoEn, datos } = leerSobre<DatosAveriaReportada>(
    payload,
    EVENTOS_INTEGRACION.AVERIA_REPORTADA,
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
      descripcion: datos.descripcion,
    },
  };
}
