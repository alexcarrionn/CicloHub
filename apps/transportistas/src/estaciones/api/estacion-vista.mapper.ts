import type { TextosAplicacion } from '../../idioma';
import type { DetalleEstacionTransportista } from '../aplicacion/servicio-detalle-estacion';
import type { ListadoEstaciones } from '../dominio/listado-estaciones';
import type {
  AnclajeEstacion,
  EstadoBicicletaAnclada,
} from '../dominio/anclajes-estacion';
import type { Estacion } from '../dominio/estacion';

export interface EstacionVista extends Estacion {
  readonly estadoTexto: string;
  readonly estadoBadgeClase: string;
}

export interface AnclajeEstacionVista extends AnclajeEstacion {
  readonly estadoTexto: string;
  readonly estadoBadgeClase: string;
  readonly bicicletaEstadoTexto: string | null;
  readonly bicicletaEstadoBadgeClase: string | null;
  readonly bicicletaIconoClase: string;
}

const CLAVES_TEXTO_ESTADO_BICICLETA: Record<
  EstadoBicicletaAnclada,
  | 'biciDisponible'
  | 'biciAlquilada'
  | 'biciEnTransito'
  | 'biciNoDisponible'
  | 'biciBaja'
> = {
  DISPONIBLE: 'biciDisponible',
  ALQUILADA: 'biciAlquilada',
  EN_TRANSITO: 'biciEnTransito',
  NO_DISPONIBLE: 'biciNoDisponible',
  BAJA: 'biciBaja',
};

const ESTILOS_ESTADO_BICICLETA: Record<
  EstadoBicicletaAnclada,
  { readonly badge: string; readonly icono: string }
> = {
  DISPONIBLE: { badge: 'badge-success', icono: 'text-success' },
  ALQUILADA: { badge: 'badge-neutral', icono: 'text-neutral' },
  EN_TRANSITO: { badge: 'badge-info', icono: 'text-info' },
  NO_DISPONIBLE: { badge: 'badge-error', icono: 'text-error' },
  BAJA: { badge: 'badge-neutral', icono: 'text-neutral' },
};

export interface DetalleEstacionVista {
  readonly estacion: EstacionVista;
  readonly anclajes: {
    readonly capacidad: number;
    readonly capacidadUtil: number;
    readonly anclajes: readonly AnclajeEstacionVista[];
  };
  readonly bicisEnTransito: readonly string[];
}

/** Prepara los estados de CicloHub con la traducción del idioma de la vista. */
export class EstacionVistaMapper {
  static listado(
    listado: ListadoEstaciones,
    textos: TextosAplicacion,
  ): {
    inscritas: EstacionVista[];
    otras: EstacionVista[];
    noDisponibles: readonly string[];
  } {
    return {
      inscritas: listado.inscritas.map((estacion) =>
        EstacionVistaMapper.estacion(estacion, textos),
      ),
      otras: listado.otras.map((estacion) =>
        EstacionVistaMapper.estacion(estacion, textos),
      ),
      noDisponibles: listado.noDisponibles,
    };
  }

  static detalle(
    detalle: DetalleEstacionTransportista,
    textos: TextosAplicacion,
  ): DetalleEstacionVista {
    return {
      estacion: EstacionVistaMapper.estacion(detalle.estacion, textos),
      anclajes: {
        capacidad: detalle.anclajes.capacidad,
        capacidadUtil: detalle.anclajes.capacidadUtil,
        anclajes: detalle.anclajes.anclajes.map((anclaje) => ({
          ...anclaje,
          estadoTexto:
            anclaje.estado === 'OPERATIVO'
              ? textos.anclajeOperativo
              : textos.anclajeAveriado,
          estadoBadgeClase:
            anclaje.estado === 'OPERATIVO' ? 'badge-success' : 'badge-error',
          bicicletaEstadoTexto:
            anclaje.bicicletaEstado === null
              ? null
              : textos[CLAVES_TEXTO_ESTADO_BICICLETA[anclaje.bicicletaEstado]],
          bicicletaEstadoBadgeClase:
            anclaje.bicicletaEstado === null
              ? null
              : ESTILOS_ESTADO_BICICLETA[anclaje.bicicletaEstado].badge,
          bicicletaIconoClase:
            anclaje.bicicletaEstado === null
              ? 'text-neutral'
              : ESTILOS_ESTADO_BICICLETA[anclaje.bicicletaEstado].icono,
        })),
      },
      bicisEnTransito: detalle.bicisEnTransito,
    };
  }

  private static estacion(
    estacion: Estacion,
    textos: TextosAplicacion,
  ): EstacionVista {
    return {
      ...estacion,
      estadoTexto:
        estacion.estado === 'ACTIVA'
          ? textos.estacionActiva
          : textos.estacionBaja,
      estadoBadgeClase:
        estacion.estado === 'ACTIVA' ? 'badge-success' : 'badge-error',
    };
  }
}
