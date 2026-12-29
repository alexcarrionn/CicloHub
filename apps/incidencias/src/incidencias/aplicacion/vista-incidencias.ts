import { EstadoIncidencia } from '../dominio/estado-incidencia';
import { TipoIncidencia } from '../dominio/tipo-incidencia';

/**
 * Una incidencia tal como la ve el gestor en su lista (modelo de lectura).
 * No es el agregado: es una foto calculada a partir de sus eventos.
 */
export interface ResumenIncidencia {
  id: string;
  tipo: TipoIncidencia;
  gestorId: string;
  bicicletaId: string;
  estacionId: string;
  usuarioId: string;
  descripcion: string;
  estado: EstadoIncidencia;
  creadaEn: Date;
}

/** Filtros de la lista del gestor. Los que no se indican no se aplican. */
export interface FiltrosIncidencias {
  estado?: EstadoIncidencia;
  tipo?: TipoIncidencia;
}

/**
 * Puerto del modelo de lectura de incidencias (CQRS). Lo mantiene al día el
 * proyector y se puede borrar y volver a calcular desde los eventos.
 */
export abstract class VistaIncidencias {
  /**
   * Guarda el resumen, o lo sustituye si ya estaba. Así, proyectar dos veces
   * el mismo evento deja la vista igual (idempotente).
   */
  abstract guardar(resumen: ResumenIncidencia): Promise<void>;

  /** Incidencias de un gestor, de la más reciente a la más antigua. */
  abstract listarDeGestor(
    gestorId: string,
    filtros?: FiltrosIncidencias,
  ): Promise<ResumenIncidencia[]>;

  /** Borra toda la vista, para reconstruirla desde los eventos. */
  abstract vaciar(): Promise<void>;
}
