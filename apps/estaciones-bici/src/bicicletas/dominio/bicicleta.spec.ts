import { UniqueEntityID } from '@app/shared';
import { Bicicleta, BiciProps } from './bicicleta';
import { GestorNecesarioError } from './errores/gestor-necesario.error';
import { LimiteBicicletasError } from './errores/limite-bicicletas.error';
import { ModeloNoValidoError } from './errores/modelo-no-valido.error';
import { EstadoBici } from './estado-bici';
import { BicicletaDadaDeAltaEvent } from './eventos/bicicleta-dada-de-alta.event';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
/** Máximo de bicicletas del plan Básico. */
const MAX_BASICO = 100;
const AHORA = new Date('2026-12-17T10:00:00Z');
const datos = { gestorId: GESTOR_ID, modelo: 'Urbana 3' };

function propsBici(cambios: Partial<BiciProps> = {}): BiciProps {
  return {
    ...datos,
    codigoBicicleta: 'BICI-3B241101E2BB',
    estado: EstadoBici.DISPONIBLE,
    fechaAlta: AHORA,
    fechaBaja: null,
    motivoBaja: null,
    ...cambios,
  };
}

/** Tantas bicicletas del gestor como se pidan, en ese estado. */
function bicicletas(cantidad: number, estado = EstadoBici.ALQUILADA) {
  return Array.from(
    { length: cantidad },
    () => Bicicleta.create(propsBici({ estado })).value as Bicicleta,
  );
}

describe('Bicicleta', () => {
  describe('create', () => {
    it('reconstruye una bicicleta guardada con su id y sin generar eventos', () => {
      const id = UniqueEntityID.create();
      const props = propsBici({
        estado: EstadoBici.BAJA,
        fechaBaja: AHORA,
        motivoBaja: 'Cuadro roto',
      });

      const bicicleta = Bicicleta.create(props, id).value as Bicicleta;

      expect(bicicleta.id.equals(id)).toBe(true);
      expect(bicicleta).toMatchObject(props);
      expect(bicicleta.pullDomainEvents()).toEqual([]);
    });

    it.each(['', '   '])('rechaza una bicicleta sin gestor ("%s")', (valor) => {
      const resultado = Bicicleta.create(propsBici({ gestorId: valor }));

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(GestorNecesarioError);
      expect((resultado.value as GestorNecesarioError).errorMessage).toBe(
        'La bicicleta necesita el id de su gestor',
      );
    });

    it.each(['', '   '])('rechaza una bicicleta sin modelo ("%s")', (valor) => {
      const resultado = Bicicleta.create(propsBici({ modelo: valor }));

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(ModeloNoValidoError);
      expect((resultado.value as ModeloNoValidoError).errorMessage).toBe(
        'El modelo de la bicicleta es obligatorio',
      );
    });

    it('quita los espacios de los extremos del modelo', () => {
      const resultado = Bicicleta.create(propsBici({ modelo: ' Urbana 3 ' }));

      expect((resultado.value as Bicicleta).modelo).toBe('Urbana 3');
    });
  });

  describe('darDeAlta', () => {
    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(AHORA);
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('da de alta la bicicleta DISPONIBLE, con su gestor y la fecha de hoy', () => {
      const resultado = Bicicleta.darDeAlta(datos, MAX_BASICO, []);

      expect(resultado.isRight()).toBe(true);
      expect(resultado.value).toMatchObject({
        ...datos,
        estado: EstadoBici.DISPONIBLE,
        fechaAlta: AHORA,
        fechaBaja: null,
        motivoBaja: null,
      });
    });

    it('asigna a cada bicicleta un código distinto', () => {
      const [una, otra] = [1, 2].map(
        () => Bicicleta.darDeAlta(datos, MAX_BASICO, []).value as Bicicleta,
      );

      expect(una.codigoBicicleta).toMatch(/^BICI-[0-9A-F]{12}$/);
      expect(una.codigoBicicleta).not.toBe(otra.codigoBicicleta);
    });

    it('registra el evento BicicletaDadaDeAlta', () => {
      const bicicleta = Bicicleta.darDeAlta(datos, MAX_BASICO, [])
        .value as Bicicleta;

      expect(bicicleta.pullDomainEvents()).toEqual([
        new BicicletaDadaDeAltaEvent(bicicleta.id.value, GESTOR_ID, AHORA),
      ]);
    });

    it('no da de alta una bicicleta con datos no válidos', () => {
      const resultado = Bicicleta.darDeAlta(
        { ...datos, modelo: '' },
        MAX_BASICO,
        [],
      );

      expect(resultado.value).toBeInstanceOf(ModeloNoValidoError);
    });

    // Valores límite del plan Básico: la número 100 entra y la 101 no
    it.each([
      [98, true],
      [99, true],
      [100, false],
      [101, false],
    ])('con %s bicicletas en el plan Básico, ¿entra otra? %s', (n, entra) => {
      const resultado = Bicicleta.darDeAlta(datos, MAX_BASICO, bicicletas(n));

      expect(resultado.isRight()).toBe(entra);
    });

    it('explica que se ha llegado al límite del plan', () => {
      const resultado = Bicicleta.darDeAlta(datos, MAX_BASICO, bicicletas(100));

      expect(resultado.value).toBeInstanceOf(LimiteBicicletasError);
      expect((resultado.value as LimiteBicicletasError).errorMessage).toBe(
        'Has llegado al máximo de bicicletas de tu plan',
      );
    });

    it('no cuenta las bicicletas dadas de baja', () => {
      const resultado = Bicicleta.darDeAlta(datos, MAX_BASICO, [
        ...bicicletas(99),
        ...bicicletas(5, EstadoBici.BAJA),
      ]);

      expect(resultado.isRight()).toBe(true);
    });

    it('no tiene límite con el plan Premium', () => {
      const resultado = Bicicleta.darDeAlta(datos, null, bicicletas(101));

      expect(resultado.isRight()).toBe(true);
    });
  });
});
