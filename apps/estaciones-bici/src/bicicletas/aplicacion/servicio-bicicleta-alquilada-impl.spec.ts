import { UniqueEntityID } from '@app/shared';
import { Capacidad } from '../../estaciones/dominio/capacidad';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import { Estacion } from '../../estaciones/dominio/estacion';
import { Ubicacion } from '../../estaciones/dominio/ubicacion';
import { RepositorioEstacionesEnMemoria } from '../../estaciones/infraestructura/repositorio-estaciones-en-memoria';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaNoAlquilableError } from '../dominio/errores/bicicleta-no-alquilable.error';
import { EstadoBici } from '../dominio/estado-bici';
import { EstadoBicicletaCambiadoEvent } from '../dominio/eventos/estado-bicicleta-cambiado.event';
import { RepositorioBicicletasEnMemoria } from '../infraestructura/repositorio-bicicletas-en-memoria';
import { RepositorioEventosProcesadosEnMemoria } from '../infraestructura/repositorio-eventos-procesados-en-memoria';
import { RepositorioOutboxEnMemoria } from '../infraestructura/repositorio-outbox-en-memoria';
import { TransaccionEnMemoria } from '../infraestructura/transaccion-en-memoria';
import { ServicioBicicletaAlquilada } from './servicio-bicicleta-alquilada';
import { ServicioBicicletaAlquiladaImpl } from './servicio-bicicleta-alquilada-impl';

const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const EVENTO_ID = '738d85c8-e1bc-4b6c-9d97-a1599858d04a';
const OCURRIDO_EN = new Date('2026-12-22T11:05:00.000Z');

function crearEstacion(): Estacion {
  return Estacion.darDeAlta(
    {
      gestorId: GESTOR_ID,
      ubicacion: Ubicacion.create({
        nombre: 'Calle Mayor, 1',
        codigoPostal: '30001',
        latitud: 37.98,
        longitud: -1.13,
      }).value as Ubicacion,
      capacidad: Capacidad.create(2).value as Capacidad,
    },
    [],
  ).value as Estacion;
}

function crearBicicleta(): Bicicleta {
  const bicicleta = Bicicleta.darDeAlta(
    { gestorId: GESTOR_ID, modelo: 'Urbana 3' },
    null,
    [],
  ).value as Bicicleta;
  bicicleta.pullDomainEvents();
  return Bicicleta.create(
    {
      codigoBicicleta: bicicleta.codigoBicicleta,
      gestorId: GESTOR_ID,
      modelo: bicicleta.modelo,
      estado: EstadoBici.DISPONIBLE,
      fechaAlta: bicicleta.fechaAlta,
      fechaBaja: null,
      motivoBaja: null,
    },
    UniqueEntityID.create(BICICLETA_ID),
  ).value as Bicicleta;
}

describe('ServicioBicicletaAlquiladaImpl (caminos e idempotencia)', () => {
  let bicicletas: RepositorioBicicletasEnMemoria;
  let estaciones: RepositorioEstacionesEnMemoria;
  let eventosProcesados: RepositorioEventosProcesadosEnMemoria;
  let outbox: RepositorioOutboxEnMemoria;
  let servicio: ServicioBicicletaAlquilada;
  let bicicleta: Bicicleta;
  let estacion: Estacion;

  const evento = {
    idEvento: EVENTO_ID,
    tipo: 'BicicletaAlquilada',
    bicicletaId: BICICLETA_ID,
    gestorId: GESTOR_ID,
    ocurridoEn: OCURRIDO_EN,
  };

  beforeEach(async () => {
    bicicletas = new RepositorioBicicletasEnMemoria();
    estaciones = new RepositorioEstacionesEnMemoria();
    eventosProcesados = new RepositorioEventosProcesadosEnMemoria();
    outbox = new RepositorioOutboxEnMemoria();
    bicicleta = crearBicicleta();
    estacion = crearEstacion();
    estacion.anclarBicicleta(BICICLETA_ID);
    await bicicletas.save(bicicleta);
    await estaciones.save(estacion);
    const transaccion = new TransaccionEnMemoria({
      bicicletas,
      estaciones,
      eventosProcesados,
      outbox,
    });
    servicio = new ServicioBicicletaAlquiladaImpl(transaccion);
  });

  it('cambia estado y anclaje, registra el evento de salida y confirma el id', async () => {
    const resultado = await servicio.aplicar(evento);

    expect(resultado.value).toBe('APLICADO');
    expect(bicicleta.estado).toBe(EstadoBici.ALQUILADA);
    expect(estacion.anclajes.map(({ bicicletaId }) => bicicletaId)).toEqual([
      null,
      null,
    ]);
    expect(outbox.eventos).toHaveLength(1);
    expect(outbox.eventos[0]).toBeInstanceOf(EstadoBicicletaCambiadoEvent);
    expect(outbox.eventos[0]).toMatchObject({
      bicicletaId: BICICLETA_ID,
      gestorId: GESTOR_ID,
      estadoAnterior: EstadoBici.DISPONIBLE,
      estadoNuevo: EstadoBici.ALQUILADA,
      occurredOn: OCURRIDO_EN,
    });
    expect(await eventosProcesados.yaProcesado(EVENTO_ID)).toBe(true);
  });

  it('no vuelve a modificar el dominio ni el Outbox al recibir el mismo evento', async () => {
    await servicio.aplicar(evento);

    const resultado = await servicio.aplicar(evento);

    expect(resultado.value).toBe('REPETIDO');
    expect(bicicleta.estado).toBe(EstadoBici.ALQUILADA);
    expect(estacion.anclajes.map(({ bicicletaId }) => bicicletaId)).toEqual([
      null,
      null,
    ]);
    expect(outbox.eventos).toHaveLength(1);
  });

  it('no marca ni publica el evento si la bicicleta no está DISPONIBLE', async () => {
    bicicleta.recoger(OCURRIDO_EN);
    bicicleta.pullDomainEvents();

    const resultado = await servicio.aplicar(evento);

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(BicicletaNoAlquilableError);
    expect(eventosProcesados.cantidad).toBe(0);
    expect(outbox.eventos).toEqual([]);
  });

  it('no marca ni publica si la bicicleta no está anclada', async () => {
    estacion.liberarBicicleta(BICICLETA_ID);

    const resultado = await servicio.aplicar(evento);

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(BicicletaNoAncladaError);
    expect(eventosProcesados.cantidad).toBe(0);
    expect(outbox.eventos).toEqual([]);
  });

  it('oculta una bicicleta de otro gestor y no confirma el evento', async () => {
    const resultado = await servicio.aplicar({
      ...evento,
      gestorId: '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10',
    });

    expect(resultado.isLeft()).toBe(true);
    expect(eventosProcesados.cantidad).toBe(0);
    expect(outbox.eventos).toEqual([]);
  });
});
