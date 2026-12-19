import { PasoPorEstacion } from '../dominio/paso-por-estacion';
import { PasoPorEstacionMapper } from './paso-por-estacion.mapper';

describe('PasoPorEstacionMapper', () => {
  it('devuelve solo la estación y cuándo llegó', () => {
    const llegadaEn = new Date('2026-12-18T09:30:00Z');
    const paso = PasoPorEstacion.registrar({
      bicicletaId: '0d5f6a1e-8c3b-4f27-9a64-7b1e2c3d4f50',
      gestorId: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10',
      estacionId: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
      llegadaEn,
    });

    expect(PasoPorEstacionMapper.aDto(paso)).toEqual({
      estacionId: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
      llegadaEn,
    });
  });
});
