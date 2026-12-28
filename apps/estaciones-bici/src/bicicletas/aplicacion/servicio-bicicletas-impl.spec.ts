import { Test } from '@nestjs/testing';
import { Capacidad } from '../../estaciones/dominio/capacidad';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { Estacion } from '../../estaciones/dominio/estacion';
import { Ubicacion } from '../../estaciones/dominio/ubicacion';
import { RepositorioEstacionesEnMemoria } from '../../estaciones/infraestructura/repositorio-estaciones-en-memoria';
import { Bicicleta } from '../dominio/bicicleta';
import { EstadoBici } from '../dominio/estado-bici';
import { RepositorioBicicletasEnMemoria } from '../infraestructura/repositorio-bicicletas-en-memoria';
import { RepositorioHistorialBicicletasEnMemoria } from '../infraestructura/repositorio-historial-bicicletas-en-memoria';
import { RepositorioOutboxEnMemoria } from '../infraestructura/repositorio-outbox-en-memoria';
import { TransaccionEnMemoria } from '../infraestructura/transaccion-en-memoria';
import { BicicletaDadaDeAltaEvent } from '../dominio/eventos/bicicleta-dada-de-alta.event';
import { LimitesGestor } from './limites-gestor';
import { Reloj } from './reloj';
import { ServicioBicicletas } from './servicio-bicicletas';
import { ServicioBicicletasImpl } from './servicio-bicicletas-impl';
import { Transaccion } from './transaccion';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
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

  it('no marca como reparada una bici NO_DISPONIBLE sin anclaje y no guarda nada (E3-111)', async () => {
    const bicicleta = Bicicleta.create({
      codigoBicicleta: 'BICI-3B241101E2BB',
      gestorId: GESTOR_ID,
      modelo: 'Urbana 3',
      estado: EstadoBici.NO_DISPONIBLE,
      fechaAlta: AHORA,
      fechaBaja: null,
      motivoBaja: null,
    }).value as Bicicleta;
    await repositorioBicicletas.save(bicicleta);
    const guardarBici = jest.spyOn(repositorioBicicletas, 'save');

    const resultado = await servicio.marcarReparada({
      gestorId: GESTOR_ID,
      bicicletaId: bicicleta.id.value,
    });

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(BicicletaNoAncladaError);
    expect(bicicleta.estado).toBe(EstadoBici.NO_DISPONIBLE);
    expect(guardarBici).not.toHaveBeenCalled();
    expect(guardarEstacion).not.toHaveBeenCalled();
    expect(outbox.eventos).toEqual([]);
  });
});
