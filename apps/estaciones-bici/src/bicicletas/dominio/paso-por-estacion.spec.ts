import { UniqueEntityID } from '@app/shared';
import { PasoPorEstacion, PasoPorEstacionProps } from './paso-por-estacion';

const props: PasoPorEstacionProps = {
  bicicletaId: '0d5f6a1e-8c3b-4f27-9a64-7b1e2c3d4f50',
  gestorId: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10',
  estacionId: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
  llegadaEn: new Date('2026-12-18T09:30:00Z'),
};

describe('PasoPorEstacion', () => {
  it('registrar crea un paso nuevo con sus datos y un id nuevo', () => {
    const paso = PasoPorEstacion.registrar(props);

    expect(paso.id).toBeInstanceOf(UniqueEntityID);
    expect(paso).toMatchObject(props);
  });

  it('cada paso registrado tiene su propio id', () => {
    const uno = PasoPorEstacion.registrar(props);
    const otro = PasoPorEstacion.registrar(props);

    expect(uno.id.equals(otro.id)).toBe(false);
  });

  it('reconstruir conserva el id guardado', () => {
    const id = UniqueEntityID.create();

    const paso = PasoPorEstacion.reconstruir(props, id);

    expect(paso.id.equals(id)).toBe(true);
    expect(paso).toMatchObject(props);
  });

  it('no comparte los datos con el objeto que recibe', () => {
    const datos = { ...props };
    const paso = PasoPorEstacion.registrar(datos);

    datos.estacionId = 'otra';

    expect(paso.estacionId).toBe(props.estacionId);
  });
});
