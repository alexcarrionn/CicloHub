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
  readonly puedeRecoger: boolean;
  readonly bicicletaEstadoTexto: string | null;
  readonly bicicletaEstadoStatusClase: string;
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
  { readonly status: string; readonly icono: string }
> = {
  DISPONIBLE: { status: 'status-success', icono: 'text-success' },
  ALQUILADA: { status: 'status-neutral', icono: 'text-neutral' },
  EN_TRANSITO: { status: 'status-info', icono: 'text-info' },
  NO_DISPONIBLE: { status: 'status-warning', icono: 'text-warning' },
  BAJA: { status: 'status-error', icono: 'text-error' },
};

export interface DetalleEstacionVista {
  readonly estacion: EstacionVista;
  readonly anclajes: {
    readonly capacidad: number;
    readonly capacidadUtil: number;
    readonly anclajes: readonly AnclajeEstacionVista[];
  };
  readonly bicisEnTransito: readonly {
    readonly bicicletaId: string;
    readonly estacionOrigenId: string;
    readonly estacionOrigenTexto: string;
    readonly puedeDejar: boolean;
  }[];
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
          puedeRecoger:
            anclaje.estado === 'OPERATIVO' &&
            anclaje.bicicletaId !== null &&
            anclaje.bicicletaEstado === 'DISPONIBLE',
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
          bicicletaEstadoStatusClase:
            anclaje.bicicletaEstado === null
              ? 'status-neutral'
              : ESTILOS_ESTADO_BICICLETA[anclaje.bicicletaEstado].status,
          bicicletaIconoClase:
            anclaje.bicicletaEstado === null
              ? 'text-neutral'
              : ESTILOS_ESTADO_BICICLETA[anclaje.bicicletaEstado].icono,
        })),
      },
      bicisEnTransito: detalle.bicisEnTransito.map((bici) => ({
        bicicletaId: bici.bicicletaId,
        estacionOrigenId: bici.estacionOrigenId,
        estacionOrigenTexto:
          bici.estacionOrigenNombre ?? textos.estacionTrasladoNoDisponible,
        puedeDejar:
          detalle.estacion.tieneHuecosLibres &&
          detalle.estacion.id !== bici.estacionOrigenId,
      })),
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
