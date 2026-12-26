import {
  DatosBicicletaDadaDeAlta,
  DatosEstadoBicicletaCambiado,
  DatosGestorAutorizado,
  DatosLimitesGestorCambiados,
  EVENTOS_INTEGRACION,
  EventoIntegracion,
  LimiteUsoIntegracion,
} from '@app/contratos';
import { validate } from 'uuid';
import {
  EventoBicicletaDadaDeAlta,
  EventoEstadoBicicletaCambiado,
  EventoGestorAutorizado,
  EventoLimitesGestorCambiados,
} from '../aplicacion/servicio-proyecciones-alquileres';
import { EstadoBicicletaAlquilable } from '../dominio/estado-bicicleta-alquilable';
import { LimitesUso } from '../dominio/limites-uso';

const PLANES_GESTOR = ['BASICO', 'PREMIUM'];
const FORMATO_FECHA_ISO = /^\d{4}-\d{2}-\d{2}T/;

function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function exigirUuid(valor: unknown, campo: string): asserts valor is string {
  if (typeof valor !== 'string' || !validate(valor)) {
    throw new Error(`Evento de integración con ${campo} no válido`);
  }
}

function exigirLimiteUso(
  valor: unknown,
  campo: string,
): asserts valor is LimiteUsoIntegracion {
  if (
    valor !== null &&
    (typeof valor !== 'number' || !Number.isInteger(valor) || valor < 0)
  ) {
    throw new Error(`Evento de integración con ${campo} no válido`);
  }
}

function leerSobre<T>(
  payload: unknown,
  tipoEsperado: string,
): EventoIntegracion<T> {
  if (
    !esRegistro(payload) ||
    typeof payload.idEvento !== 'string' ||
    typeof payload.tipo !== 'string' ||
    typeof payload.ocurridoEn !== 'string' ||
    payload.version !== 1 ||
    !esRegistro(payload.datos)
  ) {
    throw new Error('Evento de integración sin el formato esperado');
  }
  exigirUuid(payload.idEvento, 'idEvento');
  if (
    payload.tipo !== tipoEsperado ||
    !FORMATO_FECHA_ISO.test(payload.ocurridoEn) ||
    Number.isNaN(new Date(payload.ocurridoEn).getTime())
  ) {
    throw new Error(`Evento de integración ${tipoEsperado} no válido`);
  }
  return payload as unknown as EventoIntegracion<T>;
}

function exigirIdsDeBicicleta(
  datos: Pick<DatosBicicletaDadaDeAlta, 'bicicletaId' | 'gestorId'>,
): void {
  exigirUuid(datos.bicicletaId, 'bicicletaId');
  exigirUuid(datos.gestorId, 'gestorId');
}

/** Valida el mensaje externo y lo traduce al comando de aplicación de alta. */
export function aBicicletaDadaDeAlta(
  payload: unknown,
): EventoBicicletaDadaDeAlta {
  const evento = leerSobre<DatosBicicletaDadaDeAlta>(
    payload,
    EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
  );
  exigirIdsDeBicicleta(evento.datos);
  return {
    idEvento: evento.idEvento,
    tipo: evento.tipo,
    bicicletaId: evento.datos.bicicletaId,
    gestorId: evento.datos.gestorId,
  };
}

/** Valida y traduce un cambio del estado de una bicicleta. */
export function aEstadoBicicletaCambiado(
  payload: unknown,
): EventoEstadoBicicletaCambiado {
  const evento = leerSobre<DatosEstadoBicicletaCambiado>(
    payload,
    EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
  );
  exigirIdsDeBicicleta(evento.datos);
  if (
    !Object.values(EstadoBicicletaAlquilable).includes(
      evento.datos.estadoAnterior as EstadoBicicletaAlquilable,
    ) ||
    !Object.values(EstadoBicicletaAlquilable).includes(
      evento.datos.estadoNuevo as EstadoBicicletaAlquilable,
    )
  ) {
    throw new Error('Evento EstadoBicicletaCambiado con estado no válido');
  }
  return {
    idEvento: evento.idEvento,
    tipo: evento.tipo,
    bicicletaId: evento.datos.bicicletaId,
    gestorId: evento.datos.gestorId,
    estadoNuevo: evento.datos.estadoNuevo as EstadoBicicletaAlquilable,
  };
}

/** Valida y traduce la autorización de un gestor a la copia local ilimitada. */
export function aGestorAutorizado(payload: unknown): EventoGestorAutorizado {
  const evento = leerSobre<DatosGestorAutorizado>(
    payload,
    EVENTOS_INTEGRACION.GESTOR_AUTORIZADO,
  );
  exigirUuid(evento.datos.gestorId, 'gestorId');
  if (
    typeof evento.datos.plan !== 'string' ||
    !PLANES_GESTOR.includes(evento.datos.plan)
  ) {
    throw new Error('Evento GestorAutorizado con plan no válido');
  }
  return {
    idEvento: evento.idEvento,
    tipo: evento.tipo,
    gestorId: evento.datos.gestorId,
  };
}

/** Valida los límites externos y los convierte en el objeto valor del dominio. */
export function aLimitesGestorCambiados(
  payload: unknown,
): EventoLimitesGestorCambiados {
  const evento = leerSobre<DatosLimitesGestorCambiados>(
    payload,
    EVENTOS_INTEGRACION.LIMITES_GESTOR_CAMBIADOS,
  );
  exigirUuid(evento.datos.gestorId, 'gestorId');
  exigirLimiteUso(evento.datos.limiteDiarioMinutos, 'limiteDiarioMinutos');
  exigirLimiteUso(evento.datos.limiteSemanalMinutos, 'limiteSemanalMinutos');
  const resultado = LimitesUso.create({
    limiteDiarioMinutos: evento.datos.limiteDiarioMinutos,
    limiteSemanalMinutos: evento.datos.limiteSemanalMinutos,
  });
  if (resultado.isLeft()) {
    throw new Error('Evento LimitesGestorCambiados con límites no válidos');
  }
  return {
    idEvento: evento.idEvento,
    tipo: evento.tipo,
    gestorId: evento.datos.gestorId,
    limites: resultado.value,
  };
}
