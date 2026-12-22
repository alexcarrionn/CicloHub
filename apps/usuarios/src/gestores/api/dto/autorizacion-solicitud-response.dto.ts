import { ApiProperty } from '@nestjs/swagger';
import { SolicitudAltaResponseDto } from './solicitud-alta-response.dto';

/** La solicitud ya autorizada y el id del gestor que se ha creado con ella. */
export class AutorizacionSolicitudResponseDto extends SolicitudAltaResponseDto {
  /** El `gestorId` que llevará todo lo del gestor y su token. */
  @ApiProperty({ example: '0b5d8a3e-7c41-4f2a-9e6b-1d2c3b4a5f60' })
  gestorId!: string;
}
