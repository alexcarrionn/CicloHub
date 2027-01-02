import { Test } from '@nestjs/testing';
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
import { EstadoBici } from '../dominio/estado-bici';
import { RepositorioBicicletasEnMemoria } from '../infraestructura/repositorio-bicicletas-en-memoria';
import { RepositorioHistorialBicicletasEnMemoria } from '../infraestructura/repositorio-historial-bicicletas-en-memoria';
import { RepositorioOutboxEnMemoria } from '../infraestructura/repositorio-outbox-en-memoria';
import { TransaccionEnMemoria } from '../infraestructura/transaccion-en-memoria';
import { BicicletaDadaDeAltaEvent } from '../dominio/eventos/bicicleta-dada-de-alta.event';
import { BicicletaDadaDeBajaEvent } from '../dominio/eventos/bicicleta-dada-de-baja.event';
import { EstadoBicicletaCambiadoEvent } from '../dominio/eventos/estado-bicicleta-cambiado.event';
import { LimitesGestor } from '../../planes/aplicacion/limites-gestor';
import { Reloj } from './reloj';
import { ServicioBicicletas } from './servicio-bicicletas';
import { ServicioBicicletasImpl } from './servicio-bicicletas-impl';
import { Transaccion } from './transaccion';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const ESTACION_INEXISTENTE = '0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c';
const OTRA_BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const AHORA = new Date('2026-12-28T09:30:00Z');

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

  describe('baja y reparación (E3-111)', () => {
    let guardarBici: jest.SpyInstance;

    /** Bici del gestor, ya guardada en ese estado. */
    async function biciEn(estado: EstadoBici): Promise<Bicicleta> {
      const bicicleta = Bicicleta.create({
        codigoBicicleta: 'BICI-3B241101E2BB',
        gestorId: GESTOR_ID,
        modelo: 'Urbana 3',
        estado,
        fechaAlta: AHORA,
        fechaBaja: null,
        motivoBaja: null,
      }).value as Bicicleta;
      await repositorioBicicletas.save(bicicleta);
      // Desde aquí se cuentan solo los guardados del servicio
      guardarBici = jest.spyOn(repositorioBicicletas, 'save');
      return bicicleta;
    }

    const darDeBaja = (bicicletaId: string, gestorId = GESTOR_ID) =>
      servicio.darDeBaja({ gestorId, bicicletaId, motivo: 'Cuadro partido' });

    const marcarReparada = (bicicletaId: string, gestorId = GESTOR_ID) =>
      servicio.marcarReparada({ gestorId, bicicletaId });

    it('da de baja la bici, libera su anclaje y guarda los dos eventos', async () => {
      const bicicleta = await biciEn(EstadoBici.DISPONIBLE);
      estacion.anclarBicicleta(bicicleta.id.value);

      const resultado = await darDeBaja(bicicleta.id.value);

      expect(resultado.isRight()).toBe(true);
      expect(bicicleta.estado).toBe(EstadoBici.BAJA);
      expect(bicicleta.fechaBaja).toEqual(AHORA);
      expect(estacion.estaVacia()).toBe(true);
      expect(guardarBici).toHaveBeenCalledWith(bicicleta);
      expect(guardarEstacion).toHaveBeenCalledWith(estacion);
      expect(outbox.eventos).toEqual([
        expect.any(EstadoBicicletaCambiadoEvent),
        expect.any(BicicletaDadaDeBajaEvent),
      ]);
    });

    it('marca como reparada una bici anclada y guarda el evento', async () => {
      const bicicleta = await biciEn(EstadoBici.NO_DISPONIBLE);
      estacion.anclarBicicleta(bicicleta.id.value);

      const resultado = await marcarReparada(bicicleta.id.value);

      expect(resultado.isRight()).toBe(true);
      expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
      expect(guardarBici).toHaveBeenCalledWith(bicicleta);
      expect(guardarEstacion).not.toHaveBeenCalled();
      expect(outbox.eventos).toEqual([
        expect.any(EstadoBicicletaCambiadoEvent),
      ]);
    });

    it.each([
      [
        'dar de baja una bici ya de baja',
        EstadoBici.BAJA,
        darDeBaja,
        BicicletaDadaDeBajaError,
      ],
      [
        'reparar una bici alquilada',
        EstadoBici.ALQUILADA,
        marcarReparada,
        BicicletaEnUsoError,
      ],
      [
        'reparar una bici NO_DISPONIBLE sin anclaje',
        EstadoBici.NO_DISPONIBLE,
        marcarReparada,
        BicicletaNoAncladaError,
      ],
    ])('no guarda nada al %s', async (_, estado, operacion, error) => {
      const bicicleta = await biciEn(estado);

      const resultado = await operacion(bicicleta.id.value);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(error);
      expect(bicicleta.estado).toBe(estado);
      expect(guardarBici).not.toHaveBeenCalled();
      expect(guardarEstacion).not.toHaveBeenCalled();
      expect(outbox.eventos).toEqual([]);
    });

    it.each([
      ['darDeBaja', darDeBaja],
      ['marcarReparada', marcarReparada],
    ])('%s no encuentra la bici de otro gestor', async (_, operacion) => {
      const bicicleta = await biciEn(EstadoBici.NO_DISPONIBLE);

      const resultado = await operacion(bicicleta.id.value, OTRO_GESTOR_ID);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(BicicletaNoEncontradaError);
      expect(guardarBici).not.toHaveBeenCalled();
    });
  });
});
