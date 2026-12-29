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
}

export interface AnclajeEstacionVista extends AnclajeEstacion {
  readonly estadoTexto: string;
  readonly bicicletaEstadoTexto: string | null;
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
          bicicletaEstadoTexto:
            anclaje.bicicletaEstado === null
              ? null
              : textos[CLAVES_TEXTO_ESTADO_BICICLETA[anclaje.bicicletaEstado]],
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
    };
  }
}
