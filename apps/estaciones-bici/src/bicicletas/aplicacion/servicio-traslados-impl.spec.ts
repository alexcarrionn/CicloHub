import { Test } from '@nestjs/testing';
import { left } from '@app/shared';
import { Capacidad } from '../../estaciones/dominio/capacidad';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { BicicletaEnOtraEstacionError } from '../../estaciones/dominio/errores/bicicleta-en-otra-estacion.error';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { Estacion } from '../../estaciones/dominio/estacion';
import { EstacionLlenaEvent } from '../../estaciones/dominio/eventos/estacion-llena.event';
import { Ubicacion } from '../../estaciones/dominio/ubicacion';
import { RepositorioEstacionesEnMemoria } from '../../estaciones/infraestructura/repositorio-estaciones-en-memoria';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { BicicletaNoEnTransitoError } from '../dominio/errores/bicicleta-no-en-transito.error';
import { EstadoBici } from '../dominio/estado-bici';
import { EstadoBicicletaCambiadoEvent } from '../dominio/eventos/estado-bicicleta-cambiado.event';
import { PasoPorEstacion } from '../dominio/paso-por-estacion';
import { RepositorioBicicletasEnMemoria } from '../infraestructura/repositorio-bicicletas-en-memoria';
import { RepositorioHistorialBicicletasEnMemoria } from '../infraestructura/repositorio-historial-bicicletas-en-memoria';
import { RepositorioOutboxEnMemoria } from '../infraestructura/repositorio-outbox-en-memoria';
import { TransaccionEnMemoria } from '../infraestructura/transaccion-en-memoria';
import { Reloj } from './reloj';
import { ServicioTraslados } from './servicio-traslados';
import { ServicioTrasladosImpl } from './servicio-traslados-impl';
import { Transaccion } from './transaccion';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const USUARIO_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const NO_EXISTE = '0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c';
const OTRA_BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const AHORA = new Date('2026-12-18T09:30:00Z');

function estacionDe(gestorId: string, capacidad: number, latitud: number) {
  return Estacion.darDeAlta(
    {
      gestorId,
      ubicacion: Ubicacion.create({
        nombre: 'Calle Mayor, 1',
        codigoPostal: '30001',
        latitud,
        longitud: -1.13,
      }).value as Ubicacion,
      capacidad: Capacidad.create(capacidad).value as Capacidad,
    },
    [],
  ).value as Estacion;
}

describe('ServicioTrasladosImpl (E3-132)', () => {
  let bicicletas: RepositorioBicicletasEnMemoria;
  let estaciones: RepositorioEstacionesEnMemoria;
  let historial: RepositorioHistorialBicicletasEnMemoria;
  let outbox: RepositorioOutboxEnMemoria;
  let servicio: ServicioTraslados;
  let origen: Estacion;
  let destino: Estacion;
  let bicicleta: Bicicleta;
  let guardarBici: jest.SpyInstance;
  let guardarEstacion: jest.SpyInstance;

  beforeEach(async () => {
    bicicletas = new RepositorioBicicletasEnMemoria();
    estaciones = new RepositorioEstacionesEnMemoria();
    historial = new RepositorioHistorialBicicletasEnMemoria();
    outbox = new RepositorioOutboxEnMemoria();
    origen = estacionDe(GESTOR_ID, 2, 37.98);
    destino = estacionDe(GESTOR_ID, 1, 38.1);
    bicicleta = Bicicleta.darDeAlta(
      { gestorId: GESTOR_ID, modelo: 'Urbana 3' },
      null,
      [],
    ).value as Bicicleta;
    bicicleta.pullDomainEvents();
    origen.anclarBicicleta(bicicleta.id.value);
    await estaciones.save(origen);
    await estaciones.save(destino);
    await bicicletas.save(bicicleta);
    // Los repositorios en memoria devuelven el mismo objeto: para saber si se
    // guarda algo hay que mirar las llamadas, no el estado.
    guardarBici = jest.spyOn(bicicletas, 'save');
    guardarEstacion = jest.spyOn(estaciones, 'save');

    const modulo = await Test.createTestingModule({
      providers: [
        { provide: ServicioTraslados, useClass: ServicioTrasladosImpl },
        {
          provide: Transaccion,
          useValue: new TransaccionEnMemoria({
            bicicletas,
            estaciones,
            historial,
            outbox,
          }),
        },
        { provide: Reloj, useValue: { ahora: () => AHORA } },
      ],
    }).compile();
    servicio = modulo.get(ServicioTraslados);
  });

  const recoger = (
    bicicletaId = bicicleta.id.value,
    gestorId = GESTOR_ID,
    estacionId = origen.id.value,
  ) => servicio.recoger({ gestorId, bicicletaId, estacionId });

  const entregar = (
    estacionId = destino.id.value,
    bicicletaId = bicicleta.id.value,
    gestorId = GESTOR_ID,
  ) =>
    servicio.entregar({
      gestorId,
      bicicletaId,
      estacionId,
      usuarioId: USUARIO_ID,
    });

  describe('recoger', () => {
    it('pone la bici EN_TRANSITO, libera su anclaje y guarda las dos', async () => {
      const resultado = await recoger();

      expect(resultado.isRight()).toBe(true);
      expect(resultado.value).toBe(bicicleta);
      expect(bicicleta.estado).toBe(EstadoBici.EN_TRANSITO);
      expect(origen.anclajes.map((a) => a.bicicletaId)).toEqual([null, null]);
      expect(guardarBici).toHaveBeenCalledWith(bicicleta);
      expect(guardarEstacion).toHaveBeenCalledWith(origen);
      expect(outbox.eventos).toHaveLength(1);
      expect(outbox.eventos[0]).toBeInstanceOf(EstadoBicicletaCambiadoEvent);
      expect(outbox.eventos[0]).toMatchObject({
        bicicletaId: bicicleta.id.value,
        gestorId: GESTOR_ID,
        estadoAnterior: EstadoBici.DISPONIBLE,
        estadoNuevo: EstadoBici.EN_TRANSITO,
      });
    });

    it.each([
      ['no existe', NO_EXISTE, GESTOR_ID],
      ['es de otro gestor', undefined, OTRO_GESTOR_ID],
    ])('no encuentra una bici que %s', async (_, id, gestorId) => {
      const resultado = await recoger(id, gestorId);

      expect(resultado.value).toBeInstanceOf(BicicletaNoEncontradaError);
      expect(guardarBici).not.toHaveBeenCalled();
    });

    it('no recoge una bici que ya está EN_TRANSITO y no guarda nada', async () => {
      await recoger();
      guardarBici.mockClear();
      guardarEstacion.mockClear();
      outbox.limpiar();

      const resultado = await recoger();

      expect(resultado.value).toBeInstanceOf(BicicletaNoDisponibleError);
      expect(guardarBici).not.toHaveBeenCalled();
      expect(guardarEstacion).not.toHaveBeenCalled();
    });

    it('no recoge una bici DISPONIBLE que no está en ninguna estación', async () => {
      origen.liberarBicicleta(bicicleta.id.value);

      const resultado = await recoger();

      expect(resultado.value).toBeInstanceOf(BicicletaNoAncladaError);
      expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
      expect(guardarBici).not.toHaveBeenCalled();
    });

    it('no recoge una bici que está anclada en otra estación y no guarda nada', async () => {
      const resultado = await recoger(undefined, undefined, destino.id.value);

      expect(resultado.value).toBeInstanceOf(BicicletaEnOtraEstacionError);
      expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
      expect(origen.anclajes[0].bicicletaId).toBe(bicicleta.id.value);
      expect(guardarBici).not.toHaveBeenCalled();
      expect(guardarEstacion).not.toHaveBeenCalled();
      expect(outbox.eventos).toHaveLength(0);
    });

    // Las comprobaciones previas ya lo evitan, pero si el dominio cambia una
    // regla y dice que no, el servicio tiene que hacerle caso
    it('si la bici dice que no se puede recoger, devuelve su error y no guarda nada', async () => {
      const error = BicicletaNoDisponibleError.create();
      jest.spyOn(bicicleta, 'recoger').mockReturnValue(left(error));

      const resultado = await recoger();

      expect(resultado.value).toBe(error);
      expect(guardarBici).not.toHaveBeenCalled();
      expect(guardarEstacion).not.toHaveBeenCalled();
    });

    it('si la estación dice que no puede soltar la bici, devuelve su error y no guarda nada', async () => {
      const error = BicicletaNoAncladaError.create();
      jest.spyOn(origen, 'liberarBicicleta').mockReturnValue(left(error));

      const resultado = await recoger();

      expect(resultado.value).toBe(error);
      expect(guardarBici).not.toHaveBeenCalled();
      expect(guardarEstacion).not.toHaveBeenCalled();
    });
  });

  describe('entregar', () => {
    beforeEach(async () => {
      await recoger();
      guardarBici.mockClear();
      guardarEstacion.mockClear();
      outbox.limpiar();
    });

    it('ancla la bici en el destino, la pone DISPONIBLE y apunta el paso', async () => {
      const resultado = await entregar();

      expect(resultado.isRight()).toBe(true);
      expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
      expect(destino.anclajes[0].bicicletaId).toBe(bicicleta.id.value);
      expect(guardarBici).toHaveBeenCalledWith(bicicleta);
      expect(guardarEstacion).toHaveBeenCalledWith(destino);
      expect(historial.todas()).toEqual([
        expect.objectContaining({
          bicicletaId: bicicleta.id.value,
          gestorId: GESTOR_ID,
          estacionId: destino.id.value,
          llegadaEn: AHORA,
        }),
      ]);
      expect(outbox.eventos[0]).toBeInstanceOf(EstadoBicicletaCambiadoEvent);
      expect(outbox.eventos[0]).toMatchObject({
        bicicletaId: bicicleta.id.value,
        gestorId: GESTOR_ID,
        estadoAnterior: EstadoBici.EN_TRANSITO,
        estadoNuevo: EstadoBici.DISPONIBLE,
      });
    });

    it('puede dejarla en la misma estación de la que salió', async () => {
      const resultado = await entregar(origen.id.value);

      expect(resultado.isRight()).toBe(true);
      expect(origen.anclajes[0].bicicletaId).toBe(bicicleta.id.value);
    });

    it('si ocupa el último hueco guarda también EstacionLlena', async () => {
      await entregar();

      expect(outbox.eventos).toEqual([
        expect.any(EstadoBicicletaCambiadoEvent),
        new EstacionLlenaEvent(
          destino.id.value,
          GESTOR_ID,
          bicicleta.id.value,
          USUARIO_ID,
          AHORA,
        ),
      ]);
    });

    it('si queda algún hueco no guarda EstacionLlena', async () => {
      await entregar(origen.id.value);

      expect(outbox.eventos).toEqual([
        expect.any(EstadoBicicletaCambiadoEvent),
      ]);
    });

    it('con la estación llena no guarda nada y la bici sigue EN_TRANSITO', async () => {
      destino.anclarBicicleta(OTRA_BICICLETA_ID);

      const resultado = await entregar();

      expect(resultado.value).toBeInstanceOf(AnclajeNoDisponibleError);
      expect(bicicleta.estado).toBe(EstadoBici.EN_TRANSITO);
      expect(guardarBici).not.toHaveBeenCalled();
      expect(guardarEstacion).not.toHaveBeenCalled();
      expect(historial.todas()).toEqual([]);
    });

    it.each([
      ['no existe', NO_EXISTE],
      ['es de otro gestor', 'otra'],
    ])('no la deja en una estación que %s', async (_, cual) => {
      const ajena = estacionDe(OTRO_GESTOR_ID, 1, 37.98);
      await estaciones.save(ajena);
      guardarEstacion.mockClear();

      const resultado = await entregar(
        cual === 'otra' ? ajena.id.value : NO_EXISTE,
      );

      expect(resultado.value).toBeInstanceOf(EstacionNoEncontradaError);
      expect(bicicleta.estado).toBe(EstadoBici.EN_TRANSITO);
      expect(guardarEstacion).not.toHaveBeenCalled();
      expect(historial.todas()).toEqual([]);
    });

    it('no entrega una bici que no está EN_TRANSITO', async () => {
      await entregar();
      guardarBici.mockClear();
      guardarEstacion.mockClear();

      const resultado = await entregar(origen.id.value);

      expect(resultado.value).toBeInstanceOf(BicicletaNoEnTransitoError);
      expect(guardarEstacion).not.toHaveBeenCalled();
      expect(historial.todas()).toHaveLength(1);
    });

    it('una bici que no está EN_TRANSITO da ese error antes que el de la estación', async () => {
      await entregar();
      guardarEstacion.mockClear();

      const resultado = await entregar(NO_EXISTE);

      expect(resultado.value).toBeInstanceOf(BicicletaNoEnTransitoError);
      expect(guardarEstacion).not.toHaveBeenCalled();
    });

    it('no encuentra una bici de otro gestor', async () => {
      const resultado = await entregar(
        destino.id.value,
        bicicleta.id.value,
        OTRO_GESTOR_ID,
      );

      expect(resultado.value).toBeInstanceOf(BicicletaNoEncontradaError);
      expect(guardarBici).not.toHaveBeenCalled();
    });

    it('si la bici dice que no se puede entregar, devuelve su error y no guarda nada', async () => {
      const error = BicicletaNoEnTransitoError.create();
      jest.spyOn(bicicleta, 'entregar').mockReturnValue(left(error));

      const resultado = await entregar();

      expect(resultado.value).toBe(error);
      expect(guardarBici).not.toHaveBeenCalled();
      expect(guardarEstacion).not.toHaveBeenCalled();
      expect(historial.todas()).toEqual([]);
    });
  });

  describe('historial', () => {
    it('devuelve los pasos de la bici, del más antiguo al último', async () => {
      const paso = (estacionId: string, hora: string) =>
        PasoPorEstacion.registrar({
          bicicletaId: bicicleta.id.value,
          gestorId: GESTOR_ID,
          estacionId,
          llegadaEn: new Date(`2026-12-18T${hora}:00Z`),
        });
      const ultimo = paso(destino.id.value, '12:00');
      const primero = paso(origen.id.value, '08:00');
      await historial.save(ultimo);
      await historial.save(primero);

      const resultado = await servicio.historial({
        gestorId: GESTOR_ID,
        bicicletaId: bicicleta.id.value,
      });

      expect(resultado.value).toEqual([primero, ultimo]);
    });

    it('una bici sin traslados tiene el histórico vacío', async () => {
      const resultado = await servicio.historial({
        gestorId: GESTOR_ID,
        bicicletaId: bicicleta.id.value,
      });

      expect(resultado.value).toEqual([]);
    });

    it('no enseña el histórico de una bici de otro gestor', async () => {
      const resultado = await servicio.historial({
        gestorId: OTRO_GESTOR_ID,
        bicicletaId: bicicleta.id.value,
      });

      expect(resultado.value).toBeInstanceOf(BicicletaNoEncontradaError);
    });
  });
});
