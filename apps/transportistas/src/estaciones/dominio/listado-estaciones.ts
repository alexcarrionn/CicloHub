import type { Estacion } from './estacion';

/** Sin mayúsculas ni tildes: «plaza camion» encuentra «Plaza Camión». */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/**
 * Las estaciones de CicloHub, separadas en las del transportista y las demás.
 * Cada parte conserva el orden del catálogo.
 */
export class ListadoEstaciones {
  private constructor(
    readonly inscritas: readonly Estacion[],
    readonly otras: readonly Estacion[],
    /**
     * Ids de las inscripciones cuya estación ya no está en el catálogo, por
     * ejemplo porque se ha dado de baja. Se enseñan para poder desinscribirse.
     */
    readonly noDisponibles: readonly string[],
  ) {}

  static crear(
    estaciones: readonly Estacion[],
    idsInscritas: readonly string[],
  ): ListadoEstaciones {
    const ids = new Set(idsInscritas);
    const catalogo = new Set(estaciones.map(({ id }) => id));
    return new ListadoEstaciones(
      estaciones.filter(({ id }) => ids.has(id)),
      estaciones.filter(({ id }) => !ids.has(id)),
      [...ids].filter((id) => !catalogo.has(id)),
    );
  }

  /**
   * Las estaciones que tienen todas las palabras en el nombre (calle y número)
   * o en el código postal, en cualquier orden. Sin palabras, todas.
   * De las no disponibles no se sabe la dirección: no salen al buscar.
   */
  buscar(texto: string): ListadoEstaciones {
    const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
    const coincide = ({ nombre, codigoPostal }: Estacion) => {
      const direccion = normalizar(`${nombre} ${codigoPostal}`);
      return palabras.every((palabra) => direccion.includes(palabra));
    };
    return new ListadoEstaciones(
      this.inscritas.filter(coincide),
      this.otras.filter(coincide),
      palabras.length === 0 ? this.noDisponibles : [],
    );
  }
}
