import { Injectable, Logger } from '@nestjs/common';
import {
  RUTA_INTERNA_DEVOLUCIONES,
  SERVICIOS,
  urlServicio,
} from '@app/contratos';
import type { SolicitudOcuparAnclaje } from '@app/contratos';
import { Either, left, right } from '@app/shared';
import { EstacionesNoDisponiblesError } from '../aplicacion/errores/estaciones-no-disponibles.error';
import {
  ErrorOcupacionAnclaje,
  OcupacionAnclajes,
} from '../aplicacion/ocupacion-anclajes';
import { BicicletaNoDevolvibleError } from '../dominio/errores/bicicleta-no-devolvible.error';
import { EstacionDadaDeBajaError } from '../dominio/errores/estacion-dada-de-baja.error';
import { EstacionLlenaError } from '../dominio/errores/estacion-llena.error';
import { EstacionNoEncontradaError } from '../dominio/errores/estacion-no-encontrada.error';

/** Lo que espera prestamos como máximo a estaciones-bici. */
export const ESPERA_OCUPACION_MS = 5_000;

/** Errores de estaciones-bici que prestamos sabe interpretar, por su código. */
const ERRORES_POR_CODIGO: Record<string, () => ErrorOcupacionAnclaje> = {
  ESTACION_LLENA: () => EstacionLlenaError.create(),
  ESTACION_NO_ENCONTRADA: () => EstacionNoEncontradaError.create(),
  ESTACION_DADA_DE_BAJA: () => EstacionDadaDeBajaError.create(),
  // La bici es del alquiler: si estaciones-bici no la encuentra o no la tiene
  // como alquilada, no se puede devolver.
  BICICLETA_NO_ENCONTRADA: () => BicicletaNoDevolvibleError.create(),
  BICICLETA_NO_ALQUILADA: () => BicicletaNoDevolvibleError.create(),
};

/**
 * Adaptador HTTP del puerto, con el `fetch` de Node 22 para no añadir una
 * dependencia. Reenvía el token del usuario a la ruta interna de
 * estaciones-bici, que la pasarela no publica.
 */
@Injectable()
export class OcupacionAnclajesHttp extends OcupacionAnclajes {
  private readonly logger = new Logger(OcupacionAnclajesHttp.name);

  async ocupar(
    solicitud: SolicitudOcuparAnclaje,
    credencial: string,
  ): Promise<Either<ErrorOcupacionAnclaje, void>> {
    let respuesta: Response;
    try {
      respuesta = await fetch(
        `${urlServicio(SERVICIOS.ESTACIONES_BICI)}${RUTA_INTERNA_DEVOLUCIONES}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${credencial}`,
          },
          body: JSON.stringify(solicitud),
          signal: AbortSignal.timeout(ESPERA_OCUPACION_MS),
        },
      );
    } catch {
      // Sin conexión o tiempo de espera agotado
      this.logger.warn(
        `estaciones-bici no responde al devolver el alquiler ${solicitud.alquilerId}`,
      );
      return left(EstacionesNoDisponiblesError.create());
    }

    if (respuesta.ok) {
      return right(undefined);
    }
    const codigo = await OcupacionAnclajesHttp.codigoDe(respuesta);
    const error = codigo === null ? undefined : ERRORES_POR_CODIGO[codigo];
    if (error === undefined) {
      this.logger.warn(
        `estaciones-bici responde ${respuesta.status} al devolver el alquiler ${solicitud.alquilerId}`,
      );
      return left(EstacionesNoDisponiblesError.create());
    }
    return left(error());
  }

  private static async codigoDe(respuesta: Response): Promise<string | null> {
    try {
      const cuerpo: unknown = await respuesta.json();
      if (
        typeof cuerpo === 'object' &&
        cuerpo !== null &&
        'codigo' in cuerpo &&
        typeof cuerpo.codigo === 'string'
      ) {
        return cuerpo.codigo;
      }
    } catch {
      // Cuerpo vacío o que no es JSON
    }
    return null;
  }
}
