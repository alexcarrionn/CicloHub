import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ClienteCiclohub } from '../../ciclohub/cliente-ciclohub';
import { ErrorCiclohub } from '../../ciclohub/error-ciclohub';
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
    const estaciones = await this.pedirEstaciones();
    return estaciones.map(({ id, nombre, codigoPostal, capacidad }) => ({
      id,
      nombre,
      codigoPostal,
      capacidad,
    }));
  }

  private async pedirEstaciones(): Promise<EstacionCiclohub[]> {
    try {
      return await this.ciclohub.pedir<EstacionCiclohub[]>({
        url: '/estaciones',
      });
    } catch (error) {
      // Un listado no tiene errores de negocio: si lo rechaza, la cuenta de la
      // app está mal configurada y el transportista no puede hacer nada.
      if (error instanceof ErrorCiclohub) {
        throw new ServiceUnavailableException(error.message);
      }
      throw error;
    }
  }
}
