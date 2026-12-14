import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { RespuestaSalud } from '@app/contratos';
import { RUTA_SALUD, SaludResponseDto, SERVICIOS } from '@app/contratos';

/**
 * `GET /salud`: comprobación de vida del servicio. La usan el HEALTHCHECK de
 * Docker y la pasarela en `GET /salud/servicios`.
 */
@ApiTags('salud')
@Controller(RUTA_SALUD)
export class SaludController {
  @Get()
  @ApiOperation({ summary: 'Comprueba que el servicio está en marcha' })
  @ApiOkResponse({ type: SaludResponseDto })
  comprobar(): RespuestaSalud {
    return { servicio: SERVICIOS.ESTACIONES_BICI, estado: 'ok' };
  }
}
