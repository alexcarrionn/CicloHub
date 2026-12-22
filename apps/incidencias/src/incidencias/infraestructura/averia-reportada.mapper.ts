import type { DatosAveriaReportada, EventoIntegracion } from '@app/contratos';
import { AveriaRecibida } from '../aplicacion/servicio-incidencias';

const CAMPOS_TEXTO: (keyof DatosAveriaReportada)[] = [
  'alquilerId',
  'bicicletaId',
  'estacionId',
  'usuarioId',
  'gestorId',
  'descripcion',
];

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null;
}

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
  if (
    !esObjeto(payload) ||
    typeof payload.idEvento !== 'string' ||
    typeof payload.ocurridoEn !== 'string' ||
    !esObjeto(payload.datos)
  ) {
    throw new Error('AveriaReportada sin el formato de EventoIntegracion');
  }
  const ocurridoEn = new Date(payload.ocurridoEn);
  if (Number.isNaN(ocurridoEn.getTime())) {
    throw new Error(`AveriaReportada ${payload.idEvento} con fecha no válida`);
  }
  const { datos } = payload;
  const campoMal = CAMPOS_TEXTO.find(
    (campo) => typeof datos[campo] !== 'string',
  );
  if (campoMal !== undefined) {
    throw new Error(
      `AveriaReportada ${payload.idEvento} sin el campo de texto ${campoMal}`,
    );
  }
  const evento = payload as unknown as EventoIntegracion<DatosAveriaReportada>;
  return {
    idEvento: evento.idEvento,
    ocurridoEn,
    datos: {
      gestorId: evento.datos.gestorId,
      bicicletaId: evento.datos.bicicletaId,
      estacionId: evento.datos.estacionId,
      usuarioId: evento.datos.usuarioId,
      descripcion: evento.datos.descripcion,
    },
  };
}
