import { Injectable } from '@nestjs/common';
import { ClienteCiclohub } from '../../ciclohub/cliente-ciclohub';
import { CatalogoEstaciones } from '../dominio/catalogo-estaciones';
import type { Estacion } from '../dominio/estacion';

/** Lo que devuelve `GET /estaciones` y usa esta app. */
export interface EstacionCiclohub {
  id: string;
  nombre: string;
  codigoPostal: string;
  capacidad: number;
}

@Injectable()
export class CatalogoEstacionesCiclohub extends CatalogoEstaciones {
  constructor(private readonly ciclohub: ClienteCiclohub) {
    super();
  }

  async listar(): Promise<Estacion[]> {
    const estaciones = await this.ciclohub.pedir<EstacionCiclohub[]>({
      url: '/estaciones',
    });
    return estaciones.map(({ id, nombre, codigoPostal, capacidad }) => ({
      id,
      nombre,
      codigoPostal,
      capacidad,
    }));
  }
}
