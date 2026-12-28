import { UniqueEntityID } from '@app/shared';
import { Devolucion, EstadoDevolucion } from './devolucion';

const INTENTO_ID = '5b0c3f1e-8a2d-4c6e-9f10-2a3b4c5d6e7f';
const PASO_ID = '1e2d3c4b-5a69-4788-9a0b-c1d2e3f4a5b6';
const DATOS = {
  bicicletaId: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
  gestorId: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10',
  estacionId: '2a7c1e44-9b0d-4f3e-8c21-5d6e7f8a9b0c',
};

describe('Devolucion (intento de devolución, E3-72)', () => {
  it('un intento aplicado guarda su id, sus datos y el paso del histórico', () => {
    const devolucion = Devolucion.aplicada(INTENTO_ID, DATOS, PASO_ID);

    expect(devolucion.id.value).toBe(INTENTO_ID);
    expect(devolucion.bicicletaId).toBe(DATOS.bicicletaId);
    expect(devolucion.gestorId).toBe(DATOS.gestorId);
    expect(devolucion.estacionId).toBe(DATOS.estacionId);
    expect(devolucion.pasoId).toBe(PASO_ID);
    expect(devolucion.estado).toBe(EstadoDevolucion.APLICADA);
    expect(devolucion.estaAplicada()).toBe(true);
  });

  it('al anularlo deja de estar aplicado', () => {
    const devolucion = Devolucion.aplicada(INTENTO_ID, DATOS, PASO_ID);

    devolucion.anular();

    expect(devolucion.estado).toBe(EstadoDevolucion.ANULADA);
    expect(devolucion.estaAplicada()).toBe(false);
  });

  it('un intento anulado sin aplicar no tiene paso del histórico', () => {
    const devolucion = Devolucion.anuladaSinAplicar(INTENTO_ID, DATOS);

    expect(devolucion.estaAplicada()).toBe(false);
    expect(devolucion.pasoId).toBeNull();
  });

  it('se reconstruye tal cual desde la persistencia', () => {
    const props = { ...DATOS, pasoId: null, estado: EstadoDevolucion.ANULADA };

    const devolucion = Devolucion.reconstruir(
      props,
      UniqueEntityID.create(INTENTO_ID),
    );

    expect(devolucion.estado).toBe(EstadoDevolucion.ANULADA);
    expect(devolucion.id.value).toBe(INTENTO_ID);
  });
});
