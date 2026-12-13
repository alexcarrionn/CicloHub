import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import type { NombreServicio, RespuestaSalud } from '@app/contratos';
import { RUTA_SALUD, SERVICIOS, urlServicio } from '@app/contratos';

/** Milisegundos que se espera la respuesta de cada servicio. */
export const ESPERA_SALUD_MS = 2000;

export interface EstadoServicio {
  servicio: NombreServicio;
  estado: 'ok' | 'sin respuesta';
}

@Controller(RUTA_SALUD)
export class SaludController {
  /**
   * Comprobación de vida de la pasarela. No depende de los microservicios,
   * así que la pueden usar el HEALTHCHECK de Docker y el balanceador.
   */
  @Get()
  comprobar(): RespuestaSalud {
    return { servicio: 'gateway', estado: 'ok' };
  }

  /**
   * Llama a `GET /salud` de cada microservicio por HTTP. Devuelve 503 si
   * alguno no responde bien a tiempo.
   */
  @Get('servicios')
  async comprobarServicios(): Promise<EstadoServicio[]> {
    const estados = await Promise.all(
      Object.values(SERVICIOS).map((servicio) => this.preguntar(servicio)),
    );
    if (estados.some(({ estado }) => estado !== 'ok')) {
      throw new ServiceUnavailableException(estados);
    }
    return estados;
  }

  private async preguntar(servicio: NombreServicio): Promise<EstadoServicio> {
    try {
      const respuesta = await fetch(`${urlServicio(servicio)}/${RUTA_SALUD}`, {
        signal: AbortSignal.timeout(ESPERA_SALUD_MS),
      });
      return { servicio, estado: respuesta.ok ? 'ok' : 'sin respuesta' };
    } catch {
      // Sin conexión, error de red o tiempo de espera agotado.
      return { servicio, estado: 'sin respuesta' };
    }
  }
}
