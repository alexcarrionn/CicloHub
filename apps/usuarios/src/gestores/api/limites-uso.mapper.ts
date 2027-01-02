import { LimitesUso } from '../dominio/limites-uso';
import { LimitesUsoResponseDto } from './dto/limites-uso-response.dto';

export class LimitesUsoMapper {
  static aDto(limites: LimitesUso): LimitesUsoResponseDto {
    const dto = new LimitesUsoResponseDto();
    dto.limiteDiarioMinutos = limites.limiteDiarioMinutos;
    dto.limiteSemanalMinutos = limites.limiteSemanalMinutos;
    return dto;
  }
}
