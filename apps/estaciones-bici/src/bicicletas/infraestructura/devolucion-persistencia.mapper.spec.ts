import { Devolucion, EstadoDevolucion } from '../dominio/devolucion';
import { DevolucionPersistenciaMapper } from './devolucion-persistencia.mapper';

const INTENTO_ID = '5b0c3f1e-8a2d-4c6e-9f10-2a3b4c5d6e7f';
const DATOS = {
  bicicletaId: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
  gestorId: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10',
  estacionId: '2a7c1e44-9b0d-4f3e-8c21-5d6e7f8a9b0c',
};

describe('DevolucionPersistenciaMapper', () => {
  it('pasa un intento aplicado a su fila y vuelve igual', () => {
    const devolucion = Devolucion.aplicada(
      INTENTO_ID,
      DATOS,
      '1e2d3c4b-5a69-4788-9a0b-c1d2e3f4a5b6',
    );

    const fila = DevolucionPersistenciaMapper.aPersistencia(devolucion);
    const leida = DevolucionPersistenciaMapper.aDominio(fila);

    expect(fila).toMatchObject({
      intentoId: INTENTO_ID,
      ...DATOS,
      estado: EstadoDevolucion.APLICADA,
    });
    expect(leida.equals(devolucion)).toBe(true);
    expect(leida.pasoId).toBe(devolucion.pasoId);
    expect(leida.estado).toBe(EstadoDevolucion.APLICADA);
  });

  it('un intento anulado sin aplicar se guarda sin paso', () => {
    const fila = DevolucionPersistenciaMapper.aPersistencia(
      Devolucion.anuladaSinAplicar(INTENTO_ID, DATOS),
    );

    expect(fila.pasoId).toBeNull();
    expect(fila.estado).toBe(EstadoDevolucion.ANULADA);
  });
});
