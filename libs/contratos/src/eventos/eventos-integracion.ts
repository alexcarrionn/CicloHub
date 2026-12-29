import { NombreTopic, TOPICS } from './topics';

/**
 * Nombres de los eventos de integración entre microservicios. Es lo que va en
 * `eventName` al publicar y suscribirse con `EventBusPort`, nunca una cadena
 * suelta.
 */
export const EVENTOS_INTEGRACION = {
  // usuarios
  GESTOR_AUTORIZADO: 'GestorAutorizado',
  LIMITES_GESTOR_CAMBIADOS: 'LimitesGestorCambiados',
  // estaciones-bici
  BICICLETA_DADA_DE_ALTA: 'BicicletaDadaDeAlta',
  BICICLETA_DADA_DE_BAJA: 'BicicletaDadaDeBaja',
  ESTADO_BICICLETA_CAMBIADO: 'EstadoBicicletaCambiado',
  ESTACION_LLENA: 'EstacionLlena',
  // prestamos
  BICICLETA_ALQUILADA: 'BicicletaAlquilada',
  BICICLETA_DEVUELTA: 'BicicletaDevuelta',
  AVERIA_REPORTADA: 'AveriaReportada',
  LIBERAR_ANCLAJE: 'LiberarAnclaje',
} as const;

export type NombreEventoIntegracion =
  (typeof EVENTOS_INTEGRACION)[keyof typeof EVENTOS_INTEGRACION];

/** Planes del gestor que forman parte del contrato de integración. */
export type PlanGestorIntegracion = 'BASICO' | 'PREMIUM';

/**
 * Datos del evento que se emite cuando el admin autoriza a un gestor (E3-85).
 * estaciones-bici guarda el plan para aplicar los máximos del Básico.
 */
export interface DatosGestorAutorizado {
  gestorId: string;
  plan: PlanGestorIntegracion;
}

/** Datos del evento que se emite cuando se da de alta una bicicleta. */
export interface DatosBicicletaDadaDeAlta {
  bicicletaId: string;
  gestorId: string;
}

/** Datos del evento que se emite cuando se da de baja una bicicleta */
export interface DatosBicicletaDadaDeBaja {
  bicicletaId: string;
  gestorId: string;
}

/** Estados de bicicleta que forman parte del contrato de integración. */
export type EstadoBicicletaIntegracion =
  'DISPONIBLE' | 'ALQUILADA' | 'EN_TRANSITO' | 'NO_DISPONIBLE' | 'BAJA';

/** Datos del evento que se emite cuando cambia el estado de una bicicleta. */
export interface DatosEstadoBicicletaCambiado {
  bicicletaId: string;
  gestorId: string;
  estadoAnterior: EstadoBicicletaIntegracion;
  estadoNuevo: EstadoBicicletaIntegracion;
}

/**
 * Datos del evento que publica prestamos al iniciar un alquiler (E3-17).
 * `ocurridoEn` del sobre es la hora de inicio del alquiler.
 */
export interface DatosBicicletaAlquilada {
  alquilerId: string;
  bicicletaId: string;
  usuarioId: string;
  gestorId: string;
}

/**
 * Límite de uso en minutos. `null` representa que el gestor no ha fijado un
 * límite; cero es un límite válido que no permite iniciar nuevos alquileres.
 */
export type LimiteUsoIntegracion = number | null;

/** Datos que publica usuarios cuando cambian los límites de un gestor (E3-86). */
export interface DatosLimitesGestorCambiados {
  gestorId: string;
  limiteDiarioMinutos: LimiteUsoIntegracion;
  limiteSemanalMinutos: LimiteUsoIntegracion;
}

/**
 * Datos del evento que emite prestamos cuando un usuario devuelve una bici
 * marcando que está averiada (E3-72). incidencias lo escucha para abrir la
 * incidencia (E3-18).
 */
/**
 * Máximo de caracteres de la descripción de una avería. prestamos lo valida
 * antes de publicar `AveriaReportada` (E3-72): un evento que no lo cumple
 * acaba en la DLQ de incidencias y el gestor no vería la avería.
 */
export const LONGITUD_MAXIMA_DESCRIPCION_AVERIA = 500;

export interface DatosAveriaReportada {
  alquilerId: string;
  bicicletaId: string;
  /** Estación en la que se ha devuelto la bici. */
  estacionId: string;
  /** Usuario que ha reportado la avería. */
  usuarioId: string;
  /** Gestor dueño de la bici. */
  gestorId: string;
  /** Obligatoria, de 1 a `LONGITUD_MAXIMA_DESCRIPCION_AVERIA` caracteres. */
  descripcion: string;
}

/**
 * Topic en el que se publica cada evento: el del servicio que lo emite. El
 * adaptador del bus lo usa para saber dónde publicar y a qué topic
 * suscribirse.
 */
/**
 * Datos del evento que emite prestamos al cerrar un alquiler con la devolución
 * de la bici (E3-72). `averiada` indica si el usuario ha reportado una avería.
 */
export interface DatosBicicletaDevuelta {
  alquilerId: string;
  bicicletaId: string;
  usuarioId: string;
  gestorId: string;
  /** Estación en la que ha quedado anclada la bici. */
  estacionId: string;
  averiada: boolean;
}

/**
 * Datos del evento que emite estaciones-bici cuando una estación se queda sin
 * anclajes libres, por una devolución o un traslado (E3-112), o cuando un
 * usuario no puede devolver su bici en ella (E3-72). La bici y el usuario son
 * los de esa operación. incidencias lo escucha para avisar al gestor.
 */
export interface DatosEstacionLlena {
  estacionId: string;
  gestorId: string;
  bicicletaId: string;
  usuarioId: string;
}

/**
 * Compensación de la devolución (E3-72): prestamos ocupó un anclaje en
 * estaciones-bici, pero no pudo cerrar el alquiler. estaciones-bici libera el
 * anclaje y la bici vuelve a `ALQUILADA`, pero solo si la ancló ese intento.
 */
export interface DatosLiberarAnclaje {
  /** El `intentoId` de la `SolicitudOcuparAnclaje` que hay que deshacer. */
  intentoId: string;
  alquilerId: string;
  bicicletaId: string;
  estacionId: string;
  gestorId: string;
}

export const TOPIC_DE_EVENTO: Record<NombreEventoIntegracion, NombreTopic> = {
  GestorAutorizado: TOPICS.USUARIOS,
  LimitesGestorCambiados: TOPICS.USUARIOS,
  BicicletaDadaDeAlta: TOPICS.ESTACIONES_BICI,
  BicicletaDadaDeBaja: TOPICS.ESTACIONES_BICI,
  EstadoBicicletaCambiado: TOPICS.ESTACIONES_BICI,
  EstacionLlena: TOPICS.ESTACIONES_BICI,
  BicicletaAlquilada: TOPICS.PRESTAMOS,
  BicicletaDevuelta: TOPICS.PRESTAMOS,
  AveriaReportada: TOPICS.PRESTAMOS,
  LiberarAnclaje: TOPICS.PRESTAMOS,
};
