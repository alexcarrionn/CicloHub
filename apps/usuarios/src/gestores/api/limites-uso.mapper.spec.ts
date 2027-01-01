import { LimitesUso } from '../dominio/limites-uso';
import { LimitesUsoResponseDto } from './dto/limites-uso-response.dto';
import { LimitesUsoMapper } from './limites-uso.mapper';

describe('LimitesUsoMapper', () => {
  it.each([
    [null, null],
    [0, 0],
    [120, 600],
    [0, null],
    [null, 180],
  ])(
    'mapea diario=%s y semanal=%s a LimitesUsoResponseDto',
    (limiteDiarioMinutos, limiteSemanalMinutos) => {
      const limites = LimitesUso.create({
        limiteDiarioMinutos,
        limiteSemanalMinutos,
      }).value as LimitesUso;

      const dto = LimitesUsoMapper.aDto(limites);

      expect(dto).toBeInstanceOf(LimitesUsoResponseDto);
      expect(dto).toEqual({
        limiteDiarioMinutos,
        limiteSemanalMinutos,
      });
    },
  );
});
