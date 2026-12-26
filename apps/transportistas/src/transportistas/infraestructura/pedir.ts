import { ServiceUnavailableException } from '@nestjs/common';
import type { AxiosResponse } from 'axios';
import { firstValueFrom, Observable } from 'rxjs';

/**
 * Convierte el Observable de HttpService en promesa y devuelve solo los datos.
 * Si json-server falla o no responde, lanza un 503.
 */
export async function pedir<T>(
  peticion: Observable<AxiosResponse<T>>,
): Promise<T> {
  try {
    const respuesta = await firstValueFrom(peticion);
    return respuesta.data;
  } catch {
    throw new ServiceUnavailableException(
      'El servidor de datos no está disponible',
    );
  }
}
