import {
  DatosBicicletaAlquilada,
  EVENTOS_INTEGRACION,
  EventoIntegracion,
} from '@app/contratos';
import { validate } from 'uuid';
import { BicicletaAlquiladaRecibida } from '../aplicacion/servicio-bicicleta-alquilada';

function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/** Valida el sobre Kafka y lo adapta al comando de aplicación. */
export function aBicicletaAlquilada(
  payload: unknown,
): BicicletaAlquiladaRecibida {
  if (
    !esRegistro(payload) ||
    typeof payload.idEvento !== 'string' ||
    typeof payload.tipo !== 'string' ||
    typeof payload.ocurridoEn !== 'string' ||
    payload.version !== 1 ||
    !esRegistro(payload.datos)
  ) {
    throw new Error('BicicletaAlquilada sin el formato de EventoIntegracion');
  }

  const ocurridoEn = new Date(payload.ocurridoEn);
  if (
    !validate(payload.idEvento) ||
    payload.tipo !== EVENTOS_INTEGRACION.BICICLETA_ALQUILADA ||
    Number.isNaN(ocurridoEn.getTime())
  ) {
    throw new Error('BicicletaAlquilada con sobre no válido');
  }

  const datos = payload.datos as unknown as DatosBicicletaAlquilada;
  if (
    !validate(datos.alquilerId) ||
    !validate(datos.bicicletaId) ||
    !validate(datos.usuarioId) ||
    !validate(datos.gestorId)
  ) {
    throw new Error(
      `BicicletaAlquilada ${payload.idEvento} con identificadores no válidos`,
    );
  }

  const evento =
    payload as unknown as EventoIntegracion<DatosBicicletaAlquilada>;
  return {
    idEvento: evento.idEvento,
    tipo: evento.tipo,
    bicicletaId: evento.datos.bicicletaId,
    gestorId: evento.datos.gestorId,
    ocurridoEn,
  };
}
