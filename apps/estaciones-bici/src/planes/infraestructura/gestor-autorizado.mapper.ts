import {
  DatosGestorAutorizado,
  EVENTOS_INTEGRACION,
  EventoIntegracion,
} from '@app/contratos';
import { validate } from 'uuid';
import { GestorAutorizadoRecibido } from '../aplicacion/servicio-planes';
import { PlanGestor } from '../dominio/plan-gestor';

function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function esPlan(valor: unknown): valor is PlanGestor {
  return (Object.values(PlanGestor) as unknown[]).includes(valor);
}

/** Valida el mensaje de Kafka y lo adapta al servicio de planes. */
export function aGestorAutorizado(payload: unknown): GestorAutorizadoRecibido {
  if (
    !esRegistro(payload) ||
    payload.version !== 1 ||
    payload.tipo !== EVENTOS_INTEGRACION.GESTOR_AUTORIZADO ||
    !validate(payload.idEvento) ||
    !esRegistro(payload.datos)
  ) {
    throw new Error('GestorAutorizado sin el formato de EventoIntegracion');
  }

  const { idEvento, tipo, datos } =
    payload as unknown as EventoIntegracion<DatosGestorAutorizado>;
  const { gestorId, plan } = datos;
  if (!validate(gestorId) || !esPlan(plan)) {
    throw new Error(`GestorAutorizado ${idEvento} con datos no válidos`);
  }
  return { idEvento, tipo, gestorId, plan };
}
