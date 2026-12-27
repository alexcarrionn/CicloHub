import { Test } from '@nestjs/testing';
import { left } from '@app/shared';
import { Capacidad } from '../../estaciones/dominio/capacidad';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { Estacion } from '../../estaciones/dominio/estacion';
import { Ubicacion } from '../../estaciones/dominio/ubicacion';
import { RepositorioEstacionesEnMemoria } from '../../estaciones/infraestructura/repositorio-estaciones-en-memoria';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaDadaDeBajaError } from '../dominio/errores/bicicleta-dada-de-baja.error';
import { BicicletaEnUsoError } from '../dominio/errores/bicicleta-en-uso.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { BicicletaYaDisponibleError } from '../dominio/errores/bicicleta-ya-disponible.error';
import { MotivoBajaNoValidoError } from '../dominio/errores/motivo-baja-no-valido.error';
import { EstadoBici } from '../dominio/estado-bici';
import { RepositorioBicicletasEnMemoria } from '../infraestructura/repositorio-bicicletas-en-memoria';
import { RepositorioHistorialBicicletasEnMemoria } from '../infraestructura/repositorio-historial-bicicletas-en-memoria';
import { RepositorioOutboxEnMemoria } from '../infraestructura/repositorio-outbox-en-memoria';
import { TransaccionEnMemoria } from '../infraestructura/transaccion-en-memoria';
import { BicicletaDadaDeAltaEvent } from '../dominio/eventos/bicicleta-dada-de-alta.event';
import { BicicletaDadaDeBajaEvent } from '../dominio/eventos/bicicleta-dada-de-baja.event';
import { EstadoBicicletaCambiadoEvent } from '../dominio/eventos/estado-bicicleta-cambiado.event';
import { LimitesGestor } from './limites-gestor';
import { Reloj } from './reloj';
import { ServicioBicicletas } from './servicio-bicicletas';
import { ServicioBicicletasImpl } from './servicio-bicicletas-impl';
import { Transaccion } from './transaccion';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const ESTACION_INEXISTENTE = '0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c';
const OTRA_BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const AHORA = new Date('2026-12-28T09:30:00Z');
const MOTIVO = 'Cuadro partido';

describe('ServicioBicicletasImpl', () => {
  let repositorioBicicletas: RepositorioBicicletasEnMemoria;
  let repositorioEstaciones: RepositorioEstacionesEnMemoria;
  let historial: RepositorioHistorialBicicletasEnMemoria;
  let outbox: RepositorioOutboxEnMemoria;
  let servicio: ServicioBicicletas;
  let estacion: Estacion;
  let guardarEstacion: jest.SpyInstance;

  beforeEach(async () => {
    repositorioBicicletas = new RepositorioBicicletasEnMemoria();
    repositorioEstaciones = new RepositorioEstacionesEnMemoria();
    historial = new RepositorioHistorialBicicletasEnMemoria();
    outbox = new RepositorioOutboxEnMemoria();
    estacion = Estacion.darDeAlta(
      {
        gestorId: GESTOR_ID,
        ubicacion: Ubicacion.create({
          nombre: 'Calle Mayor, 1',
          codigoPostal: '30001',
          latitud: 37.98,
          longitud: -1.13,
        }).value as Ubicacion,
        capacidad: Capacidad.create(1).value as Capacidad,
      },
      [],
    ).value as Estacion;
    await repositorioEstaciones.save(estacion);
    // El repositorio en memoria devuelve el mismo objeto: para saber si la
    // estación se guarda hay que mirar la llamada, no su estado.
    guardarEstacion = jest.spyOn(repositorioEstaciones, 'save');

    const modulo = await Test.createTestingModule({
      providers: [
        { provide: ServicioBicicletas, useClass: ServicioBicicletasImpl },
        {
          provide: Transaccion,
          useValue: new TransaccionEnMemoria({
            bicicletas: repositorioBicicletas,
            estaciones: repositorioEstaciones,
            historial,
            outbox,
          }),
        },
        {
          provide: LimitesGestor,
          useValue: { maxBicicletas: () => Promise.resolve(null) },
        },
        { provide: Reloj, useValue: { ahora: () => AHORA } },
      ],
    }).compile();
    servicio = modulo.get(ServicioBicicletas);
  });

  it('guarda la bicicleta y la estación con el anclaje ocupado', async () => {
    const resultado = await servicio.darDeAlta({
      gestorId: GESTOR_ID,
      estacionId: estacion.id.value,
      modelo: 'Urbana 3',
    });

    expect(resultado.isRight()).toBe(true);
    const bicicleta = resultado.value as Bicicleta;
    expect(repositorioBicicletas.todas()).toEqual([bicicleta]);
    expect(guardarEstacion).toHaveBeenCalledTimes(1);
    expect(guardarEstacion).toHaveBeenCalledWith(estacion);
    expect(estacion.anclajes[0].bicicletaId).toBe(bicicleta.id.value);
    expect(outbox.eventos).toHaveLength(1);
    expect(outbox.eventos[0]).toBeInstanceOf(BicicletaDadaDeAltaEvent);
    expect(outbox.eventos[0]).toMatchObject({
      bicicletaId: bicicleta.id.value,
      gestorId: GESTOR_ID,
    });
  });

  it('apunta la estación del alta como la primera del histórico (E3-132)', async () => {
    const resultado = await servicio.darDeAlta({
      gestorId: GESTOR_ID,
      estacionId: estacion.id.value,
      modelo: 'Urbana 3',
    });

    const bicicleta = resultado.value as Bicicleta;
    expect(historial.todas()).toEqual([
      expect.objectContaining({
        bicicletaId: bicicleta.id.value,
        gestorId: GESTOR_ID,
        estacionId: estacion.id.value,
        llegadaEn: bicicleta.fechaAlta,
      }),
    ]);
  });

  it('no guarda nada si la estación no tiene huecos', async () => {
    estacion.anclarBicicleta(OTRA_BICICLETA_ID);

    const resultado = await servicio.darDeAlta({
      gestorId: GESTOR_ID,
      estacionId: estacion.id.value,
      modelo: 'Urbana 3',
    });

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(AnclajeNoDisponibleError);
    expect(repositorioBicicletas.todas()).toEqual([]);
    expect(guardarEstacion).not.toHaveBeenCalled();
    expect(historial.todas()).toEqual([]);
  });

  it('no guarda nada si la estación no existe', async () => {
    const resultado = await servicio.darDeAlta({
      gestorId: GESTOR_ID,
      estacionId: ESTACION_INEXISTENTE,
      modelo: 'Urbana 3',
    });

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(EstacionNoEncontradaError);
    expect(repositorioBicicletas.todas()).toEqual([]);
    expect(guardarEstacion).not.toHaveBeenCalled();
    expect(historial.todas()).toEqual([]);
  });

  // Caja blanca: un caso por camino de cada método
  describe('baja y reparación (E3-111)', () => {
    let guardarBici: jest.SpyInstance;

    /** Bici del gestor en ese estado, guardada y, si se pide, anclada. */
    async function biciEn(
      estado: EstadoBici,
      { anclada }: { anclada: boolean },
    ): Promise<Bicicleta> {
      const bicicleta = Bicicleta.create({
        codigoBicicleta: 'BICI-3B241101E2BB',
        gestorId: GESTOR_ID,
        modelo: 'Urbana 3',
        estado,
        fechaAlta: new Date('2026-12-17T10:00:00Z'),
        fechaBaja: null,
        motivoBaja: null,
      }).value as Bicicleta;
      await repositorioBicicletas.save(bicicleta);
      if (anclada) {
        estacion.anclarBicicleta(bicicleta.id.value);
      }
      // Desde aquí se cuentan solo los guardados del servicio
      guardarBici = jest.spyOn(repositorioBicicletas, 'save');
      return bicicleta;
    }

    function esperarQueNoSeGuardaNada(): void {
      expect(guardarBici).not.toHaveBeenCalled();
      expect(guardarEstacion).not.toHaveBeenCalled();
      expect(outbox.eventos).toEqual([]);
    }

    describe('darDeBaja', () => {
      const darDeBaja = (
        bicicletaId: string,
        { gestorId = GESTOR_ID, motivo = MOTIVO } = {},
      ) => servicio.darDeBaja({ gestorId, bicicletaId, motivo });

      it.each([EstadoBici.DISPONIBLE, EstadoBici.NO_DISPONIBLE])(
        'da de baja una bici %s, libera su anclaje y guarda los dos eventos',
        async (estado) => {
          const bicicleta = await biciEn(estado, { anclada: true });

          const resultado = await darDeBaja(bicicleta.id.value);

          expect(resultado.isRight()).toBe(true);
          expect(resultado.value).toBe(bicicleta);
          expect(bicicleta.estado).toBe(EstadoBici.BAJA);
          expect(bicicleta.fechaBaja).toEqual(AHORA);
          expect(bicicleta.motivoBaja).toBe(MOTIVO);
          expect(estacion.estaVacia()).toBe(true);
          expect(guardarBici).toHaveBeenCalledWith(bicicleta);
          expect(guardarEstacion).toHaveBeenCalledWith(estacion);
          expect(outbox.eventos).toHaveLength(2);
          expect(outbox.eventos[0]).toBeInstanceOf(
            EstadoBicicletaCambiadoEvent,
          );
          expect(outbox.eventos[1]).toBeInstanceOf(BicicletaDadaDeBajaEvent);
        },
      );

      it('da de baja una bici que no está en ninguna estación', async () => {
        const bicicleta = await biciEn(EstadoBici.NO_DISPONIBLE, {
          anclada: false,
        });

        const resultado = await darDeBaja(bicicleta.id.value);

        expect(resultado.isRight()).toBe(true);
        expect(guardarBici).toHaveBeenCalledWith(bicicleta);
        expect(guardarEstacion).not.toHaveBeenCalled();
        expect(outbox.eventos).toHaveLength(2);
      });

      it.each([
        [EstadoBici.ALQUILADA, BicicletaEnUsoError],
        [EstadoBici.EN_TRANSITO, BicicletaEnUsoError],
        [EstadoBici.BAJA, BicicletaDadaDeBajaError],
      ])(
        'no da de baja una bici %s y no guarda nada',
        async (estado, error) => {
          const bicicleta = await biciEn(estado, { anclada: false });

          const resultado = await darDeBaja(bicicleta.id.value);

          expect(resultado.isLeft()).toBe(true);
          expect(resultado.value).toBeInstanceOf(error);
          esperarQueNoSeGuardaNada();
        },
      );

      it.each([
        ['vacío', ''],
        ['de solo espacios', '   '],
        ['de 501 caracteres', 'a'.repeat(501)],
      ])(
        'con un motivo %s no guarda nada y la bici sigue anclada',
        async (_, motivo) => {
          const bicicleta = await biciEn(EstadoBici.DISPONIBLE, {
            anclada: true,
          });

          const resultado = await darDeBaja(bicicleta.id.value, { motivo });

          expect(resultado.isLeft()).toBe(true);
          expect(resultado.value).toBeInstanceOf(MotivoBajaNoValidoError);
          expect(estacion.estaVacia()).toBe(false);
          esperarQueNoSeGuardaNada();
        },
      );

      it('acepta un motivo de 500 caracteres', async () => {
        const bicicleta = await biciEn(EstadoBici.DISPONIBLE, {
          anclada: true,
        });

        const resultado = await darDeBaja(bicicleta.id.value, {
          motivo: 'a'.repeat(500),
        });

        expect(resultado.isRight()).toBe(true);
      });

      it('no encuentra una bici de otro gestor y no la cambia', async () => {
        const bicicleta = await biciEn(EstadoBici.DISPONIBLE, {
          anclada: true,
        });

        const resultado = await darDeBaja(bicicleta.id.value, {
          gestorId: OTRO_GESTOR_ID,
        });

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(BicicletaNoEncontradaError);
        expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
        esperarQueNoSeGuardaNada();
      });

      it('si la estación no puede soltar la bici, devuelve su error y no guarda nada', async () => {
        const bicicleta = await biciEn(EstadoBici.DISPONIBLE, {
          anclada: true,
        });
        jest
          .spyOn(estacion, 'liberarBicicleta')
          .mockReturnValue(left(BicicletaNoAncladaError.create()));

        const resultado = await darDeBaja(bicicleta.id.value);

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(BicicletaNoAncladaError);
        esperarQueNoSeGuardaNada();
      });
    });

    describe('marcarReparada', () => {
      const marcarReparada = (bicicletaId: string, gestorId = GESTOR_ID) =>
        servicio.marcarReparada({ gestorId, bicicletaId });

      it('una bici NO_DISPONIBLE vuelve a DISPONIBLE en el mismo anclaje', async () => {
        const bicicleta = await biciEn(EstadoBici.NO_DISPONIBLE, {
          anclada: true,
        });

        const resultado = await marcarReparada(bicicleta.id.value);

        expect(resultado.isRight()).toBe(true);
        expect(resultado.value).toBe(bicicleta);
        expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
        expect(estacion.anclajes[0].bicicletaId).toBe(bicicleta.id.value);
        expect(guardarBici).toHaveBeenCalledWith(bicicleta);
        expect(guardarEstacion).not.toHaveBeenCalled();
        expect(outbox.eventos).toEqual([
          new EstadoBicicletaCambiadoEvent(
            bicicleta.id.value,
            GESTOR_ID,
            EstadoBici.NO_DISPONIBLE,
            EstadoBici.DISPONIBLE,
            AHORA,
          ),
        ]);
      });

      it('no repara una bici NO_DISPONIBLE que no está en ninguna estación', async () => {
        const bicicleta = await biciEn(EstadoBici.NO_DISPONIBLE, {
          anclada: false,
        });

        const resultado = await marcarReparada(bicicleta.id.value);

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(BicicletaNoAncladaError);
        expect(bicicleta.estado).toBe(EstadoBici.NO_DISPONIBLE);
        esperarQueNoSeGuardaNada();
      });

      // ALQUILADA y EN_TRANSITO no están ancladas: su error es que están en uso
      it.each([
        [EstadoBici.DISPONIBLE, true, BicicletaYaDisponibleError],
        [EstadoBici.ALQUILADA, false, BicicletaEnUsoError],
        [EstadoBici.EN_TRANSITO, false, BicicletaEnUsoError],
        [EstadoBici.BAJA, false, BicicletaDadaDeBajaError],
      ])(
        'no repara una bici %s (anclada: %s) y no guarda nada',
        async (estado, anclada, error) => {
          const bicicleta = await biciEn(estado, { anclada });

          const resultado = await marcarReparada(bicicleta.id.value);

          expect(resultado.isLeft()).toBe(true);
          expect(resultado.value).toBeInstanceOf(error);
          expect(bicicleta.estado).toBe(estado);
          esperarQueNoSeGuardaNada();
        },
      );

      it('no encuentra una bici de otro gestor y no la cambia', async () => {
        const bicicleta = await biciEn(EstadoBici.NO_DISPONIBLE, {
          anclada: true,
        });

        const resultado = await marcarReparada(
          bicicleta.id.value,
          OTRO_GESTOR_ID,
        );

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(BicicletaNoEncontradaError);
        expect(bicicleta.estado).toBe(EstadoBici.NO_DISPONIBLE);
        esperarQueNoSeGuardaNada();
      });
    });
  });
});
