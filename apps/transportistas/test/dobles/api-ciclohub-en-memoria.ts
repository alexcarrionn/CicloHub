import { ServiceUnavailableException } from '@nestjs/common';
import { left, right, type Either } from '../../src/compartido/dominio/either';
import { ApiCicloHub } from '../../src/traslados/dominio/api-ciclohub';
import { ErrorTraslado } from '../../src/traslados/dominio/errores/error-traslado';

type EstadoBici = 'DISPONIBLE' | 'ALQUILADA' | 'EN_TRANSITO';

/**
 * CicloHub en memoria, con las mismas reglas que E3-132: solo se recoge una
 * bici disponible de su estación y solo se deja una bici en tránsito en una estación con hueco.
 */
export class ApiCicloHubEnMemoria extends ApiCicloHub {
  readonly bicis = new Map<
    string,
    { estado: EstadoBici; estacionId?: string }
  >();

  readonly huecosLibres = new Map<string, number>();

  /** Simula lo que hace el adaptador real si CicloHub no responde. */
  caida = false;

  recoger(
    bicicletaId: string,
    estacionId: string,
  ): Promise<Either<ErrorTraslado, void>> {
    if (this.caida) return Promise.reject(new ServiceUnavailableException());
    const bici = this.bicis.get(bicicletaId);
    if (!bici) return Promise.resolve(left(ErrorTraslado.biciNoEncontrada()));
    // Como E3-132: tiene que estar DISPONIBLE y anclada en esa estación
    if (bici.estado !== 'DISPONIBLE' || bici.estacionId !== estacionId) {
      return Promise.resolve(left(ErrorTraslado.biciNoDisponible()));
    }
    this.cambiarHuecos(estacionId, 1);
    this.bicis.set(bicicletaId, { estado: 'EN_TRANSITO' });
    return Promise.resolve(right(undefined));
  }

  entregar(
    bicicletaId: string,
    estacionId: string,
  ): Promise<Either<ErrorTraslado, void>> {
    if (this.caida) return Promise.reject(new ServiceUnavailableException());
    if (this.bicis.get(bicicletaId)?.estado !== 'EN_TRANSITO') {
      return Promise.resolve(left(ErrorTraslado.biciNoEnTransito()));
    }
    if ((this.huecosLibres.get(estacionId) ?? 0) === 0) {
      return Promise.resolve(left(ErrorTraslado.estacionLlena()));
    }
    this.cambiarHuecos(estacionId, -1);
    this.bicis.set(bicicletaId, { estado: 'DISPONIBLE', estacionId });
    return Promise.resolve(right(undefined));
  }

  private cambiarHuecos(estacionId: string, cambio: number): void {
    this.huecosLibres.set(
      estacionId,
      (this.huecosLibres.get(estacionId) ?? 0) + cambio,
    );
  }
}
