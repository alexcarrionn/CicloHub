import { Controller, Get } from '@nestjs/common';
import type { RespuestaSalud } from '@app/contratos';
import { RUTA_SALUD, SERVICIOS } from '@app/contratos';

/**
 * `GET /salud`: comprobación de vida del servicio. La usan el HEALTHCHECK de
 * Docker y la pasarela en `GET /salud/servicios`.
 */
@Controller(RUTA_SALUD)
export class SaludController {
  @Get()
  comprobar(): RespuestaSalud {
    return { servicio: SERVICIOS.ESTACIONES_BICI, estado: 'ok' };
  }
}
