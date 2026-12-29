import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ClienteCiclohub } from '../../ciclohub/cliente-ciclohub';
import { ErrorCiclohub } from '../../ciclohub/error-ciclohub';
import { Either, left, right } from '../../compartido/dominio/either';
import { ApiCicloHub } from '../dominio/api-ciclohub';
import { ErrorTraslado } from '../dominio/errores/error-traslado';

/** Código de error de la API de CicloHub (E3-132) → error del traslado. */
const ERRORES_CICLOHUB: Record<string, () => ErrorTraslado> = {
  BICICLETA_NO_ENCONTRADA: () => ErrorTraslado.biciNoEncontrada(),
  BICICLETA_NO_DISPONIBLE: () => ErrorTraslado.biciNoDisponible(),
  BICICLETA_NO_ANCLADA: () => ErrorTraslado.biciNoDisponible(),
  BICICLETA_EN_OTRA_ESTACION: () => ErrorTraslado.biciNoDisponible(),
  BICICLETA_NO_EN_TRANSITO: () => ErrorTraslado.biciNoEnTransito(),
  ESTACION_NO_ENCONTRADA: () => ErrorTraslado.estacionNoEncontrada(),
  ESTACION_DADA_DE_BAJA: () => ErrorTraslado.estacionNoEncontrada(),
  ESTACION_LLENA: () => ErrorTraslado.estacionLlena(),
};

/**
 * Adaptador del puerto contra la pasarela de CicloHub. Usa el `ClienteCiclohub`
 * de E3-89, que entra con la cuenta de la app y renueva el token.
 */
@Injectable()
export class ApiCicloHubHttp extends ApiCicloHub {
  private readonly logger = new Logger(ApiCicloHubHttp.name);

  constructor(private readonly cliente: ClienteCiclohub) {
    super();
  }

  recoger(
    bicicletaId: string,
    estacionId: string,
  ): Promise<Either<ErrorTraslado, void>> {
    return this.enviar(
      `/bicicletas/${encodeURIComponent(bicicletaId)}/recogida`,
      { estacionId },
    );
  }

  entregar(
    bicicletaId: string,
    estacionId: string,
  ): Promise<Either<ErrorTraslado, void>> {
    return this.enviar(
      `/bicicletas/${encodeURIComponent(bicicletaId)}/entrega`,
      { estacionId },
    );
  }

  /**
   * Los rechazos de negocio vuelven en el `Either`. Si CicloHub no está
   * disponible, el cliente ya lanza un 503 y se deja pasar. Cualquier otro
   * rechazo (por ejemplo, 403 porque la cuenta de la app no tiene el rol) es
   * un fallo de configuración: para el transportista, CicloHub no responde.
   */
  private async enviar(
    url: string,
    datos?: object,
  ): Promise<Either<ErrorTraslado, void>> {
    try {
      await this.cliente.pedir<unknown>({ method: 'POST', url, data: datos });
      return right(undefined);
    } catch (error) {
      if (!(error instanceof ErrorCiclohub)) {
        throw error;
      }
      const crearError = ERRORES_CICLOHUB[error.codigo ?? ''];
      if (crearError === undefined) {
        this.logger.error(`CicloHub rechaza el traslado: ${error.message}`);
        throw new ServiceUnavailableException('CicloHub no está disponible');
      }
      return left(crearError());
    }
  }
}
