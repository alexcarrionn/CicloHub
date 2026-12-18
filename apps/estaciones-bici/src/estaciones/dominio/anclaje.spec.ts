import { UniqueEntityID } from '@app/shared';
import { Anclaje } from './anclaje';
import { AnclajeNoDisponibleError } from './errores/anclaje-no-disponible.error';
import { AnclajeOcupadoError } from './errores/anclaje-ocupado.error';
import { EstadoAnclaje } from './estado-anclaje';

const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';

function conBici(): Anclaje {
  return Anclaje.reconstruir(
    { numero: 1, estado: EstadoAnclaje.OPERATIVO, bicicletaId: BICICLETA_ID },
    UniqueEntityID.create(),
  );
}

describe('Anclaje', () => {
  it('un anclaje nuevo está OPERATIVO, libre y con su número', () => {
    const anclaje = Anclaje.nuevo(3);

    expect(anclaje.id).toBeInstanceOf(UniqueEntityID);
    expect(anclaje.numero).toBe(3);
    expect(anclaje.estado).toBe(EstadoAnclaje.OPERATIVO);
    expect(anclaje.bicicletaId).toBeNull();
    expect(anclaje.estaLibre()).toBe(true);
  });

  it('reconstruir conserva el id y los datos guardados', () => {
    const id = UniqueEntityID.create();

    const anclaje = Anclaje.reconstruir(
      { numero: 2, estado: EstadoAnclaje.AVERIADO, bicicletaId: null },
      id,
    );

    expect(anclaje.id.equals(id)).toBe(true);
    expect(anclaje.numero).toBe(2);
    expect(anclaje.estado).toBe(EstadoAnclaje.AVERIADO);
  });

  it('un anclaje con bici no está libre', () => {
    const anclaje = conBici();

    expect(anclaje.bicicletaId).toBe(BICICLETA_ID);
    expect(anclaje.estaLibre()).toBe(false);
  });

  describe('cambiarEstado', () => {
    it('marca como AVERIADO un anclaje libre', () => {
      const anclaje = Anclaje.nuevo(1);

      const resultado = anclaje.cambiarEstado(EstadoAnclaje.AVERIADO);

      expect(resultado.isRight()).toBe(true);
      expect(anclaje.estado).toBe(EstadoAnclaje.AVERIADO);
    });

    it('vuelve a poner OPERATIVO un anclaje averiado', () => {
      const anclaje = Anclaje.nuevo(1);
      anclaje.cambiarEstado(EstadoAnclaje.AVERIADO);

      const resultado = anclaje.cambiarEstado(EstadoAnclaje.OPERATIVO);

      expect(resultado.isRight()).toBe(true);
      expect(anclaje.estado).toBe(EstadoAnclaje.OPERATIVO);
    });

    it('no marca como AVERIADO un anclaje con bici y no lo cambia', () => {
      const anclaje = conBici();

      const resultado = anclaje.cambiarEstado(EstadoAnclaje.AVERIADO);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(AnclajeOcupadoError);
      expect((resultado.value as AnclajeOcupadoError).errorMessage).toBe(
        'Retira antes la bicicleta del anclaje',
      );
      expect(anclaje.estado).toBe(EstadoAnclaje.OPERATIVO);
    });

    it('sí deja marcar OPERATIVO un anclaje con bici', () => {
      const anclaje = conBici();

      expect(anclaje.cambiarEstado(EstadoAnclaje.OPERATIVO).isRight()).toBe(
        true,
      );
    });
  });

  // Caja blanca: las dos condiciones de estaDisponible (operativo y libre)
  describe('ocupar (E3-21)', () => {
    const OTRA_BICICLETA_ID = '0d5f6a1e-8c3b-4f27-9a64-7b1e2c3d4f50';

    it('ancla la bici en un anclaje operativo y libre', () => {
      const anclaje = Anclaje.nuevo(1);

      const resultado = anclaje.ocupar(BICICLETA_ID);

      expect(resultado.isRight()).toBe(true);
      expect(anclaje.bicicletaId).toBe(BICICLETA_ID);
      expect(anclaje.estaDisponible()).toBe(false);
    });

    it.each([
      {
        caso: 'ocupado',
        estado: EstadoAnclaje.OPERATIVO,
        bicicletaId: BICICLETA_ID,
      },
      { caso: 'averiado', estado: EstadoAnclaje.AVERIADO, bicicletaId: null },
    ])(
      'no ancla la bici en un anclaje $caso y no lo cambia',
      ({ estado, bicicletaId }) => {
        const anclaje = Anclaje.reconstruir(
          { numero: 1, estado, bicicletaId },
          UniqueEntityID.create(),
        );

        const resultado = anclaje.ocupar(OTRA_BICICLETA_ID);

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(AnclajeNoDisponibleError);
        expect(anclaje.bicicletaId).toBe(bicicletaId);
      },
    );
  });

  describe('liberar (E3-132)', () => {
    it('deja libre un anclaje con bici y no cambia su estado', () => {
      const anclaje = conBici();

      anclaje.liberar();

      expect(anclaje.bicicletaId).toBeNull();
      expect(anclaje.estaLibre()).toBe(true);
      expect(anclaje.estado).toBe(EstadoAnclaje.OPERATIVO);
    });
  });
});
