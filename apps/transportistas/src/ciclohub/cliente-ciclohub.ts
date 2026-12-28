import { HttpService } from '@nestjs/axios';
import {
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type AxiosRequestConfig, isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import { ErrorCiclohub } from './error-ciclohub';

const RUTA_SESIONES = '/sesiones';

/**
 * Cliente de la API de CicloHub, a través de su pasarela. Entra con la cuenta
 * de la app (rol TRANSPORTISTA), no con la del transportista, y guarda el token
 * en el servidor: nunca llega al navegador.
 */
@Injectable()
export class ClienteCiclohub {
  private readonly logger = new Logger(ClienteCiclohub.name);

  /** Es una promesa para que varias peticiones a la vez entren una sola vez. */
  private token: Promise<string> | null = null;

  constructor(
    private readonly http: HttpService,
    private readonly configuracion: ConfigService,
  ) {}

  /**
   * Hace la petición con el token y devuelve los datos. Si el token ha
   * caducado, entra otra vez y la repite una sola vez.
   *
   * Lanza `ErrorCiclohub` si la API la rechaza (4xx) y un 503 si no responde,
   * falla o no acepta la cuenta de la app.
   */
  async pedir<T>(peticion: AxiosRequestConfig): Promise<T> {
    const usado = this.obtenerToken();
    try {
      return await this.enviar<T>(peticion, await usado);
    } catch (error) {
      if (!ClienteCiclohub.esNoAutenticado(error)) {
        throw this.traducir(error);
      }
    }

    // Otra petición puede haberlo renovado ya: entonces se usa el nuevo.
    if (this.token === usado) {
      this.token = null;
    }
    try {
      return await this.enviar<T>(peticion, await this.obtenerToken());
    } catch (error) {
      throw ClienteCiclohub.esNoAutenticado(error)
        ? this.noDisponible('no acepta el token de la app')
        : this.traducir(error);
    }
  }

  private async enviar<T>(
    peticion: AxiosRequestConfig,
    token: string,
  ): Promise<T> {
    const respuesta = await firstValueFrom(
      this.http.request<T>({
        ...peticion,
        headers: { ...peticion.headers, Authorization: `Bearer ${token}` },
      }),
    );
    return respuesta.data;
  }

  private obtenerToken(): Promise<string> {
    if (this.token === null) {
      const nuevo = this.iniciarSesion();
      this.token = nuevo;
      // Un fallo no se guarda: la siguiente petición vuelve a intentarlo.
      nuevo.catch(() => {
        if (this.token === nuevo) {
          this.token = null;
        }
      });
    }
    return this.token;
  }

  private async iniciarSesion(): Promise<string> {
    const email = this.configuracion.get<string>('CICLOHUB_EMAIL');
    const contrasena = this.configuracion.get<string>('CICLOHUB_CONTRASENA');
    if (!email || !contrasena) {
      throw this.noDisponible('faltan CICLOHUB_EMAIL o CICLOHUB_CONTRASENA');
    }
    try {
      const { data } = await firstValueFrom(
        this.http.request<{ token: string }>({
          method: 'POST',
          url: RUTA_SESIONES,
          data: { email, contrasena },
        }),
      );
      return data.token;
    } catch (error) {
      const estado = isAxiosError(error) ? error.response?.status : undefined;
      throw this.noDisponible(
        `no se puede iniciar sesión (${estado ?? 'sin respuesta'})`,
      );
    }
  }

  private traducir(error: unknown): Error {
    // Ya traducido: el fallo ha sido al iniciar sesión.
    if (error instanceof ServiceUnavailableException) {
      return error;
    }
    const respuesta = isAxiosError<{ codigo?: string }>(error)
      ? error.response
      : undefined;
    if (
      respuesta === undefined ||
      respuesta.status >= Number(HttpStatus.INTERNAL_SERVER_ERROR)
    ) {
      return this.noDisponible(
        `la petición falla (${respuesta?.status ?? 'sin respuesta'})`,
      );
    }
    return new ErrorCiclohub(respuesta.status, respuesta.data?.codigo ?? null);
  }

  /** El motivo va al log; a quien usa la app no se le dan detalles. */
  private noDisponible(motivo: string): ServiceUnavailableException {
    this.logger.warn(`CicloHub: ${motivo}`);
    return new ServiceUnavailableException('CicloHub no está disponible');
  }

  private static esNoAutenticado(error: unknown): boolean {
    return (
      isAxiosError(error) &&
      error.response?.status === Number(HttpStatus.UNAUTHORIZED)
    );
  }
}
