import { CatalogoEstaciones } from '../../src/estaciones/dominio/catalogo-estaciones';
import type { AnclajesEstacion } from '../../src/estaciones/dominio/anclajes-estacion';
import type { Estacion } from '../../src/estaciones/dominio/estacion';

/** Estaciones ficticias, por orden de nombre como las devuelve CicloHub. */
export const CAMPUS: Estacion = {
  id: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10',
  nombre: 'Campus Universitario, s/n',
  codigoPostal: '30100',
  capacidad: 8,
  estado: 'ACTIVA',
  tieneHuecosLibres: true,
  tieneBicisDisponibles: true,
};
export const CAMION: Estacion = {
  id: '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10',
  nombre: 'Plaza del Camión, 7',
  codigoPostal: '30007',
  capacidad: 10,
  estado: 'ACTIVA',
  tieneHuecosLibres: true,
  tieneBicisDisponibles: false,
};
export const MAYOR: Estacion = {
  id: 'c2c7d10a-7fd6-4481-a0ad-7aa0de4f1b1a',
  nombre: 'Plaza Mayor, 1',
  codigoPostal: '30001',
  capacidad: 12,
  estado: 'ACTIVA',
  tieneHuecosLibres: false,
  tieneBicisDisponibles: true,
};

export const ESTACIONES: readonly Estacion[] = [CAMPUS, CAMION, MAYOR];

/** Doble de la API de CicloHub. `fallo` hace que falle la consulta. */
export class CatalogoEnMemoria extends CatalogoEstaciones {
  fallo: Error | null = null;

  readonly anclajes = new Map<string, AnclajesEstacion>();

  constructor(public estaciones: readonly Estacion[] = ESTACIONES) {
    super();
  }

  listar(): Promise<Estacion[]> {
    return this.fallo === null
      ? Promise.resolve([...this.estaciones])
      : Promise.reject(this.fallo);
  }

  consultarAnclajes(estacionId: string): Promise<AnclajesEstacion | null> {
    return this.fallo === null
      ? Promise.resolve(this.anclajes.get(estacionId) ?? null)
      : Promise.reject(this.fallo);
  }
}
