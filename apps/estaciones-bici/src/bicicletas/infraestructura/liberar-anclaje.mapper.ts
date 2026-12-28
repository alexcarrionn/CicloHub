import {
  DatosLiberarAnclaje,
  EVENTOS_INTEGRACION,
  EventoIntegracion,
} from '@app/contratos';
import { validate } from 'uuid';
import { LiberarAnclajeRecibido } from '../aplicacion/servicio-devoluciones';

function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/** Valida el sobre Kafka de `LiberarAnclaje` (E3-72) y lo adapta. */
export function aLiberarAnclaje(payload: unknown): LiberarAnclajeRecibido {
  if (
    !esRegistro(payload) ||
    typeof payload.idEvento !== 'string' ||
    typeof payload.tipo !== 'string' ||
    typeof payload.ocurridoEn !== 'string' ||
    payload.version !== 1 ||
    !esRegistro(payload.datos)
  ) {
    throw new Error('LiberarAnclaje sin el formato de EventoIntegracion');
  }

  const ocurridoEn = new Date(payload.ocurridoEn);
  if (
    !validate(payload.idEvento) ||
    payload.tipo !== EVENTOS_INTEGRACION.LIBERAR_ANCLAJE ||
    Number.isNaN(ocurridoEn.getTime())
  ) {
    throw new Error('LiberarAnclaje con sobre no válido');
  }

  const datos = payload.datos as unknown as DatosLiberarAnclaje;
  if (
    !validate(datos.intentoId) ||
    !validate(datos.alquilerId) ||
    !validate(datos.bicicletaId) ||
    !validate(datos.estacionId) ||
    !validate(datos.gestorId)
  ) {
    throw new Error(
      `LiberarAnclaje ${payload.idEvento} con identificadores no válidos`,
    );
  }

  const evento = payload as unknown as EventoIntegracion<DatosLiberarAnclaje>;
  return {
    idEvento: evento.idEvento,
    tipo: evento.tipo,
    intentoId: evento.datos.intentoId,
    bicicletaId: evento.datos.bicicletaId,
    estacionId: evento.datos.estacionId,
    gestorId: evento.datos.gestorId,
    ocurridoEn,
  };
}
