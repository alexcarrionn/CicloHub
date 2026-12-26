import { LimitesUso } from '../dominio/limites-uso';
import { LimitesUsoPersistenciaMapper } from './limites-uso-persistencia.mapper';

describe('LimitesUsoPersistenciaMapper', () => {
  it('conserva los límites numéricos y el valor ilimitado', () => {
    const limites = LimitesUso.create({
      limiteDiarioMinutos: 60,
      limiteSemanalMinutos: null,
    }).value as LimitesUso;

    const fila = LimitesUsoPersistenciaMapper.aPersistencia(
      'gestor-1',
      limites,
    );
    const reconstruidos = LimitesUsoPersistenciaMapper.aDominio(fila);

    expect(fila).toMatchObject({
      gestorId: 'gestor-1',
      limiteDiarioMinutos: 60,
      limiteSemanalMinutos: null,
    });
    expect(reconstruidos.equals(limites)).toBe(true);
  });
});
