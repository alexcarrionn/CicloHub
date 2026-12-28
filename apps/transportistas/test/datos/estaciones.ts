import { CatalogoEstaciones } from '../../src/estaciones/dominio/catalogo-estaciones';
import type { Estacion } from '../../src/estaciones/dominio/estacion';

/** Estaciones ficticias, por orden de nombre como las devuelve CicloHub. */
export const CAMPUS: Estacion = {
  id: 'e-campus',
  nombre: 'Campus Universitario, s/n',
  codigoPostal: '30100',
  capacidad: 8,
};
export const CAMION: Estacion = {
  id: 'e-camion',
  nombre: 'Plaza del Camión, 7',
  codigoPostal: '30007',
  capacidad: 10,
};
export const MAYOR: Estacion = {
  id: 'e-mayor',
  nombre: 'Plaza Mayor, 1',
  codigoPostal: '30001',
  capacidad: 12,
};

export const ESTACIONES: readonly Estacion[] = [CAMPUS, CAMION, MAYOR];

/** Doble de la API de CicloHub. `fallo` hace que falle la consulta. */
export class CatalogoEnMemoria extends CatalogoEstaciones {
  fallo: Error | null = null;

  constructor(private readonly estaciones: readonly Estacion[] = ESTACIONES) {
    super();
  }

  listar(): Promise<Estacion[]> {
    return this.fallo === null
      ? Promise.resolve([...this.estaciones])
      : Promise.reject(this.fallo);
  }
}
