import { UniqueEntityID } from '@app/shared';
import { Bicicleta, BiciProps } from './bicicleta';
import { BicicletaDadaDeBajaError } from './errores/bicicleta-dada-de-baja.error';
import { BicicletaEnUsoError } from './errores/bicicleta-en-uso.error';
import { BicicletaNoAlquilableError } from './errores/bicicleta-no-alquilable.error';
import { BicicletaNoDisponibleError } from './errores/bicicleta-no-disponible.error';
import { BicicletaNoEnTransitoError } from './errores/bicicleta-no-en-transito.error';
import { BicicletaYaDisponibleError } from './errores/bicicleta-ya-disponible.error';
import { GestorNecesarioError } from './errores/gestor-necesario.error';
import { LimiteBicicletasError } from './errores/limite-bicicletas.error';
import { ModeloNoValidoError } from './errores/modelo-no-valido.error';
import { MotivoBajaNoValidoError } from './errores/motivo-baja-no-valido.error';
import { EstadoBici } from './estado-bici';
import { BicicletaDadaDeAltaEvent } from './eventos/bicicleta-dada-de-alta.event';
import { BicicletaDadaDeBajaEvent } from './eventos/bicicleta-dada-de-baja.event';
import { EstadoBicicletaCambiadoEvent } from './eventos/estado-bicicleta-cambiado.event';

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

  describe('traslados (E3-132)', () => {
    const MAS_TARDE = new Date('2026-12-18T09:30:00Z');

    function biciEn(estado: EstadoBici): Bicicleta {
      return Bicicleta.create(propsBici({ estado })).value as Bicicleta;
    }

    it.each([
      [EstadoBici.DISPONIBLE, true, false],
      [EstadoBici.EN_TRANSITO, false, true],
      [EstadoBici.ALQUILADA, false, false],
      [EstadoBici.NO_DISPONIBLE, false, false],
      [EstadoBici.BAJA, false, false],
    ])(
      'una bici %s: disponible %s, en tránsito %s',
      (estado, disponible, enTransito) => {
        const bicicleta = biciEn(estado);

        expect(bicicleta.estaDisponible()).toBe(disponible);
        expect(bicicleta.estaEnTransito()).toBe(enTransito);
      },
    );

    it('recoger pasa una bici DISPONIBLE a EN_TRANSITO y lo avisa con un evento', () => {
      const bicicleta = biciEn(EstadoBici.DISPONIBLE);

      const resultado = bicicleta.recoger(MAS_TARDE);

      expect(resultado.isRight()).toBe(true);
      expect(bicicleta.estado).toBe(EstadoBici.EN_TRANSITO);
      expect(bicicleta.pullDomainEvents()).toEqual([
        new EstadoBicicletaCambiadoEvent(
          bicicleta.id.value,
          GESTOR_ID,
          EstadoBici.DISPONIBLE,
          EstadoBici.EN_TRANSITO,
          MAS_TARDE,
        ),
      ]);
    });

    it.each([
      EstadoBici.ALQUILADA,
      EstadoBici.EN_TRANSITO,
      EstadoBici.NO_DISPONIBLE,
      EstadoBici.BAJA,
    ])('no recoge una bici %s ni la cambia', (estado) => {
      const bicicleta = biciEn(estado);

      const resultado = bicicleta.recoger(MAS_TARDE);

      expect(resultado.value).toBeInstanceOf(BicicletaNoDisponibleError);
      expect((resultado.value as BicicletaNoDisponibleError).errorMessage).toBe(
        'La bicicleta no está disponible para recogerla',
      );
      expect(bicicleta.estado).toBe(estado);
      expect(bicicleta.pullDomainEvents()).toEqual([]);
    });

    it('entregar vuelve a poner DISPONIBLE una bici EN_TRANSITO, con su evento', () => {
      const bicicleta = biciEn(EstadoBici.EN_TRANSITO);

      const resultado = bicicleta.entregar(MAS_TARDE);

      expect(resultado.isRight()).toBe(true);
      expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
      expect(bicicleta.pullDomainEvents()).toEqual([
        new EstadoBicicletaCambiadoEvent(
          bicicleta.id.value,
          GESTOR_ID,
          EstadoBici.EN_TRANSITO,
          EstadoBici.DISPONIBLE,
          MAS_TARDE,
        ),
      ]);
    });

    it.each([
      EstadoBici.DISPONIBLE,
      EstadoBici.ALQUILADA,
      EstadoBici.NO_DISPONIBLE,
      EstadoBici.BAJA,
    ])('no entrega una bici %s ni la cambia', (estado) => {
      const bicicleta = biciEn(estado);

      const resultado = bicicleta.entregar(MAS_TARDE);

      expect(resultado.value).toBeInstanceOf(BicicletaNoEnTransitoError);
      expect((resultado.value as BicicletaNoEnTransitoError).errorMessage).toBe(
        'La bicicleta no está en tránsito',
      );
      expect(bicicleta.estado).toBe(estado);
      expect(bicicleta.pullDomainEvents()).toEqual([]);
    });
  });

  describe('alquilar (E3-17)', () => {
    it('pasa de DISPONIBLE a ALQUILADA y registra el cambio de estado', () => {
      const bicicleta = Bicicleta.create(propsBici()).value as Bicicleta;

      const resultado = bicicleta.alquilar(AHORA);

      expect(resultado.isRight()).toBe(true);
      expect(bicicleta.estado).toBe(EstadoBici.ALQUILADA);
      expect(bicicleta.pullDomainEvents()).toEqual([
        new EstadoBicicletaCambiadoEvent(
          bicicleta.id.value,
          GESTOR_ID,
          EstadoBici.DISPONIBLE,
          EstadoBici.ALQUILADA,
          AHORA,
        ),
      ]);
    });

    it.each([
      EstadoBici.ALQUILADA,
      EstadoBici.EN_TRANSITO,
      EstadoBici.NO_DISPONIBLE,
      EstadoBici.BAJA,
    ])('no alquila una bicicleta en estado %s', (estado) => {
      const bicicleta = Bicicleta.create(propsBici({ estado }))
        .value as Bicicleta;

      const resultado = bicicleta.alquilar(AHORA);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(BicicletaNoAlquilableError);
      expect(bicicleta.estado).toBe(estado);
      expect(bicicleta.pullDomainEvents()).toEqual([]);
    });
  });

  // Caja blanca: un caso por camino de cada método. Caja negra: valores límite
  // de la longitud del motivo.
  describe('baja y reparación (E3-111)', () => {
    const MAS_TARDE = new Date('2026-12-28T09:30:00Z');
    const MOTIVO = 'Cuadro partido';
    /** Máximo de caracteres del motivo de la baja. */
    const MAX_MOTIVO = 500;

    function biciEn(estado: EstadoBici): Bicicleta {
      return Bicicleta.create(propsBici({ estado })).value as Bicicleta;
    }

    it.each([
      [EstadoBici.DISPONIBLE, false],
      [EstadoBici.ALQUILADA, false],
      [EstadoBici.EN_TRANSITO, false],
      [EstadoBici.NO_DISPONIBLE, true],
      [EstadoBici.BAJA, false],
    ])('una bici %s: no disponible %s', (estado, noDisponible) => {
      expect(biciEn(estado).estaNoDisponible()).toBe(noDisponible);
    });

    describe('darDeBaja', () => {
      it.each([EstadoBici.DISPONIBLE, EstadoBici.NO_DISPONIBLE])(
        'da de baja una bici %s con la fecha y el motivo, y registra los dos eventos',
        (estado) => {
          const bicicleta = biciEn(estado);

          const resultado = bicicleta.darDeBaja(MOTIVO, MAS_TARDE);

          expect(resultado.isRight()).toBe(true);
          expect(bicicleta.estado).toBe(EstadoBici.BAJA);
          expect(bicicleta.fechaBaja).toEqual(MAS_TARDE);
          expect(bicicleta.motivoBaja).toBe(MOTIVO);
          const eventos = bicicleta.pullDomainEvents();
          expect(eventos).toEqual([
            new EstadoBicicletaCambiadoEvent(
              bicicleta.id.value,
              GESTOR_ID,
              estado,
              EstadoBici.BAJA,
              MAS_TARDE,
            ),
            new BicicletaDadaDeBajaEvent(
              bicicleta.id.value,
              GESTOR_ID,
              MAS_TARDE,
            ),
          ]);
          // toEqual no mira la clase de cada evento
          expect(eventos[1]).toBeInstanceOf(BicicletaDadaDeBajaEvent);
        },
      );

      it.each([
        [EstadoBici.ALQUILADA, BicicletaEnUsoError],
        [EstadoBici.EN_TRANSITO, BicicletaEnUsoError],
        [EstadoBici.BAJA, BicicletaDadaDeBajaError],
      ])('no da de baja una bici %s ni la cambia', (estado, error) => {
        const bicicleta = biciEn(estado);

        const resultado = bicicleta.darDeBaja(MOTIVO, MAS_TARDE);

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(error);
        expect(bicicleta.estado).toBe(estado);
        expect(bicicleta.fechaBaja).toBeNull();
        expect(bicicleta.motivoBaja).toBeNull();
        expect(bicicleta.pullDomainEvents()).toEqual([]);
      });

      it('una segunda baja conserva la fecha y el motivo de la primera', () => {
        const bicicleta = biciEn(EstadoBici.DISPONIBLE);
        bicicleta.darDeBaja(MOTIVO, AHORA);

        const resultado = bicicleta.darDeBaja('Otro motivo', MAS_TARDE);

        expect(resultado.value).toBeInstanceOf(BicicletaDadaDeBajaError);
        expect(bicicleta.fechaBaja).toEqual(AHORA);
        expect(bicicleta.motivoBaja).toBe(MOTIVO);
      });

      it.each([
        ['vacío', ''],
        ['de solo espacios', '   '],
        ['de 501 caracteres', 'a'.repeat(MAX_MOTIVO + 1)],
      ])('rechaza un motivo %s y no cambia la bici', (_, motivo) => {
        const bicicleta = biciEn(EstadoBici.DISPONIBLE);

        const resultado = bicicleta.darDeBaja(motivo, MAS_TARDE);

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(MotivoBajaNoValidoError);
        expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
        expect(bicicleta.fechaBaja).toBeNull();
        expect(bicicleta.motivoBaja).toBeNull();
        expect(bicicleta.pullDomainEvents()).toEqual([]);
      });

      it.each([1, MAX_MOTIVO - 1, MAX_MOTIVO])(
        'acepta un motivo de %i caracteres',
        (longitud) => {
          const bicicleta = biciEn(EstadoBici.DISPONIBLE);
          const motivo = 'a'.repeat(longitud);

          const resultado = bicicleta.darDeBaja(motivo, MAS_TARDE);

          expect(resultado.isRight()).toBe(true);
          expect(bicicleta.motivoBaja).toBe(motivo);
        },
      );

      it('los espacios de los extremos no se guardan ni cuentan en el máximo', () => {
        const bicicleta = biciEn(EstadoBici.DISPONIBLE);
        const motivo = 'a'.repeat(MAX_MOTIVO);

        const resultado = bicicleta.darDeBaja(`  ${motivo}  `, MAS_TARDE);

        expect(resultado.isRight()).toBe(true);
        expect(bicicleta.motivoBaja).toBe(motivo);
      });
    });

    describe('marcarReparada', () => {
      it('una bici NO_DISPONIBLE vuelve a DISPONIBLE y registra el cambio', () => {
        const bicicleta = biciEn(EstadoBici.NO_DISPONIBLE);

        const resultado = bicicleta.marcarReparada(MAS_TARDE);

        expect(resultado.isRight()).toBe(true);
        expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
        expect(bicicleta.pullDomainEvents()).toEqual([
          new EstadoBicicletaCambiadoEvent(
            bicicleta.id.value,
            GESTOR_ID,
            EstadoBici.NO_DISPONIBLE,
            EstadoBici.DISPONIBLE,
            MAS_TARDE,
          ),
        ]);
      });

      it.each([
        [EstadoBici.DISPONIBLE, BicicletaYaDisponibleError],
        [EstadoBici.ALQUILADA, BicicletaEnUsoError],
        [EstadoBici.EN_TRANSITO, BicicletaEnUsoError],
        [EstadoBici.BAJA, BicicletaDadaDeBajaError],
      ])('no marca como reparada una bici %s ni la cambia', (estado, error) => {
        const bicicleta = biciEn(estado);

        const resultado = bicicleta.marcarReparada(MAS_TARDE);

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(error);
        expect(bicicleta.estado).toBe(estado);
        expect(bicicleta.pullDomainEvents()).toEqual([]);
      });
    });

    it('usa el mensaje literal de Jira para una bici en uso', () => {
      expect(BicicletaEnUsoError.create().errorMessage).toBe(
        'La bicicleta está en uso',
      );
    });
  });
});
