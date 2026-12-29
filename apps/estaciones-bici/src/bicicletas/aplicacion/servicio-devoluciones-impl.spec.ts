import { UniqueEntityID } from '@app/shared';
import { Capacidad } from '../../estaciones/dominio/capacidad';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { EstacionDadaDeBajaError } from '../../estaciones/dominio/errores/estacion-dada-de-baja.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { Estacion } from '../../estaciones/dominio/estacion';
import { EstacionLlenaEvent } from '../../estaciones/dominio/eventos/estacion-llena.event';
import { Ubicacion } from '../../estaciones/dominio/ubicacion';
import { RepositorioEstacionesEnMemoria } from '../../estaciones/infraestructura/repositorio-estaciones-en-memoria';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaNoAlquiladaError } from '../dominio/errores/bicicleta-no-alquilada.error';
import { Devolucion, EstadoDevolucion } from '../dominio/devolucion';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { DevolucionAnuladaError } from '../dominio/errores/devolucion-anulada.error';
import { EstadoBici } from '../dominio/estado-bici';
import { EstadoBicicletaCambiadoEvent } from '../dominio/eventos/estado-bicicleta-cambiado.event';
import { RepositorioBicicletasEnMemoria } from '../infraestructura/repositorio-bicicletas-en-memoria';
import { RepositorioDevolucionesEnMemoria } from '../infraestructura/repositorio-devoluciones-en-memoria';
import { RepositorioEventosProcesadosEnMemoria } from '../infraestructura/repositorio-eventos-procesados-en-memoria';
import { RepositorioHistorialBicicletasEnMemoria } from '../infraestructura/repositorio-historial-bicicletas-en-memoria';
import { RepositorioOutboxEnMemoria } from '../infraestructura/repositorio-outbox-en-memoria';
import { TransaccionEnMemoria } from '../infraestructura/transaccion-en-memoria';
import { LiberarAnclajeRecibido } from './servicio-devoluciones';
import { ServicioDevolucionesImpl } from './servicio-devoluciones-impl';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const USUARIO_ID = '3d5f7a91-2b4c-4d6e-8f01-23456789abcd';
const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const OTRA_BICICLETA_ID = '0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c';
const EVENTO_ID = '738d85c8-e1bc-4b6c-9d97-a1599858d04a';
const OTRO_EVENTO_ID = '1e2d3c4b-5a69-4788-9a0b-c1d2e3f4a5b6';
const INTENTO_ID = '5b0c3f1e-8a2d-4c6e-9f10-2a3b4c5d6e7f';
const REINTENTO_ID = '8c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';
const AHORA = new Date('2026-12-28T10:00:00Z');

function crearEstacion(capacidad = 2): Estacion {
  return Estacion.darDeAlta(
    {
      gestorId: GESTOR_ID,
      ubicacion: Ubicacion.create({
        nombre: 'Calle Mayor, 1',
        codigoPostal: '30001',
        latitud: 37.98,
        longitud: -1.13,
      }).value as Ubicacion,
      capacidad: Capacidad.create(capacidad).value as Capacidad,
    },
    [],
  ).value as Estacion;
}

function crearBicicleta(id: string, estado: EstadoBici): Bicicleta {
  return Bicicleta.create(
    {
      codigoBicicleta: `BICI-${id.slice(0, 12).toUpperCase()}`,
      gestorId: GESTOR_ID,
      modelo: 'Urbana 3',
      estado,
      fechaAlta: AHORA,
      fechaBaja: null,
      motivoBaja: null,
    },
    UniqueEntityID.create(id),
  ).value as Bicicleta;
}

describe('ServicioDevolucionesImpl (E3-72)', () => {
  let bicicletas: RepositorioBicicletasEnMemoria;
  let estaciones: RepositorioEstacionesEnMemoria;
  let historial: RepositorioHistorialBicicletasEnMemoria;
  let outbox: RepositorioOutboxEnMemoria;
  let eventosProcesados: RepositorioEventosProcesadosEnMemoria;
  let devoluciones: RepositorioDevolucionesEnMemoria;
  let servicio: ServicioDevolucionesImpl;
  let estacion: Estacion;
  let bicicleta: Bicicleta;
  let guardarBici: jest.SpyInstance;

  beforeEach(async () => {
    bicicletas = new RepositorioBicicletasEnMemoria();
    estaciones = new RepositorioEstacionesEnMemoria();
    historial = new RepositorioHistorialBicicletasEnMemoria();
    outbox = new RepositorioOutboxEnMemoria();
    eventosProcesados = new RepositorioEventosProcesadosEnMemoria();
    devoluciones = new RepositorioDevolucionesEnMemoria();
    estacion = crearEstacion();
    bicicleta = crearBicicleta(BICICLETA_ID, EstadoBici.ALQUILADA);
    await estaciones.save(estacion);
    await bicicletas.save(bicicleta);
    guardarBici = jest.spyOn(bicicletas, 'save');
    servicio = new ServicioDevolucionesImpl(
      new TransaccionEnMemoria({
        bicicletas,
        estaciones,
        historial,
        outbox,
        eventosProcesados,
        devoluciones,
      }),
      { ahora: () => AHORA },
    );
  });

  const ocupar = (
    cambios: Partial<Parameters<typeof servicio.ocuparAnclaje>[0]> = {},
  ) =>
    servicio.ocuparAnclaje({
      intentoId: INTENTO_ID,
      gestorId: GESTOR_ID,
      usuarioId: USUARIO_ID,
      bicicletaId: BICICLETA_ID,
      estacionId: estacion.id.value,
      averiada: false,
      ...cambios,
    });

  describe('ocuparAnclaje', () => {
    it('ancla la bici, la deja DISPONIBLE y guarda su paso por la estación', async () => {
      const resultado = await ocupar();

      expect(resultado.isRight()).toBe(true);
      expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
      expect(estacion.anclajes.map((a) => a.bicicletaId)).toContain(
        BICICLETA_ID,
      );
      const pasos = await historial.findByBicicleta(BICICLETA_ID, GESTOR_ID);
      expect(pasos).toHaveLength(1);
      expect(pasos[0].estacionId).toBe(estacion.id.value);
      expect(pasos[0].llegadaEn).toEqual(AHORA);
      expect(outbox.eventos).toHaveLength(1);
      expect(outbox.eventos[0]).toBeInstanceOf(EstadoBicicletaCambiadoEvent);
    });

    it('apunta que este intento ancló la bici y qué paso del histórico guardó', async () => {
      await ocupar();

      const intento = await devoluciones.findByIdDeGestor(
        INTENTO_ID,
        GESTOR_ID,
      );
      const [paso] = await historial.findByBicicleta(BICICLETA_ID, GESTOR_ID);
      expect(intento?.estado).toBe(EstadoDevolucion.APLICADA);
      expect(intento?.estacionId).toBe(estacion.id.value);
      expect(intento?.pasoId).toBe(paso.id.value);
    });

    it('rechaza un intento que ya se anuló, sin anclar la bici', async () => {
      await devoluciones.save(
        Devolucion.anuladaSinAplicar(INTENTO_ID, {
          bicicletaId: BICICLETA_ID,
          gestorId: GESTOR_ID,
          estacionId: estacion.id.value,
        }),
      );

      const resultado = await ocupar();

      expect(resultado.value).toBeInstanceOf(DevolucionAnuladaError);
      expect(bicicleta.estado).toBe(EstadoBici.ALQUILADA);
      expect(estacion.anclajes.map((a) => a.bicicletaId)).not.toContain(
        BICICLETA_ID,
      );
    });

    it('deja NO_DISPONIBLE una bici averiada', async () => {
      const resultado = await ocupar({ averiada: true });

      expect(resultado.isRight()).toBe(true);
      expect(bicicleta.estado).toBe(EstadoBici.NO_DISPONIBLE);
    });

    it('si ocupa el último hueco guarda también EstacionLlena (E3-112)', async () => {
      estacion = crearEstacion(1);
      await estaciones.save(estacion);

      const resultado = await ocupar({ estacionId: estacion.id.value });

      expect(resultado.isRight()).toBe(true);
      expect(outbox.eventos).toEqual([
        expect.any(EstadoBicicletaCambiadoEvent),
        new EstacionLlenaEvent(
          estacion.id.value,
          GESTOR_ID,
          BICICLETA_ID,
          USUARIO_ID,
          AHORA,
        ),
      ]);
    });

    it('con la estación llena no cambia nada y guarda EstacionLlena', async () => {
      estacion = crearEstacion(1);
      estacion.anclarBicicleta(OTRA_BICICLETA_ID);
      await estaciones.save(estacion);

      const resultado = await ocupar({ estacionId: estacion.id.value });

      expect(resultado.value).toBeInstanceOf(AnclajeNoDisponibleError);
      expect(bicicleta.estado).toBe(EstadoBici.ALQUILADA);
      expect(guardarBici).not.toHaveBeenCalled();
      expect(outbox.eventos).toEqual([
        new EstacionLlenaEvent(
          estacion.id.value,
          GESTOR_ID,
          BICICLETA_ID,
          USUARIO_ID,
          AHORA,
        ),
      ]);
    });

    it('no ancla en una estación dada de baja ni guarda EstacionLlena', async () => {
      estacion.darDeBaja();
      await estaciones.save(estacion);

      const resultado = await ocupar();

      expect(resultado.value).toBeInstanceOf(EstacionDadaDeBajaError);
      expect(outbox.eventos).toEqual([]);
    });

    it.each([
      ['no existe', { bicicletaId: OTRA_BICICLETA_ID }],
      ['es de otro gestor', { gestorId: OTRO_GESTOR_ID }],
    ])('no encuentra una bici que %s', async (_, cambios) => {
      const resultado = await ocupar(cambios);

      expect(resultado.value).toBeInstanceOf(BicicletaNoEncontradaError);
    });

    it('no devuelve una bici que no está alquilada', async () => {
      await bicicletas.save(
        crearBicicleta(OTRA_BICICLETA_ID, EstadoBici.DISPONIBLE),
      );

      const resultado = await ocupar({ bicicletaId: OTRA_BICICLETA_ID });

      expect(resultado.value).toBeInstanceOf(BicicletaNoAlquiladaError);
      // Se rechaza antes de tocar la estación.
      expect(estacion.anclajes.map((a) => a.bicicletaId)).not.toContain(
        OTRA_BICICLETA_ID,
      );
    });

    it('no encuentra una estación que no existe', async () => {
      const resultado = await ocupar({ estacionId: OTRA_BICICLETA_ID });

      expect(resultado.value).toBeInstanceOf(EstacionNoEncontradaError);
      expect(bicicleta.estado).toBe(EstadoBici.ALQUILADA);
    });
  });

  describe('liberarAnclaje (compensación)', () => {
    const evento = (
      cambios: Partial<LiberarAnclajeRecibido> = {},
    ): LiberarAnclajeRecibido => ({
      idEvento: EVENTO_ID,
      tipo: 'LiberarAnclaje',
      intentoId: INTENTO_ID,
      bicicletaId: BICICLETA_ID,
      estacionId: estacion.id.value,
      gestorId: GESTOR_ID,
      ocurridoEn: AHORA,
      ...cambios,
    });

    it('libera el anclaje, borra su paso del histórico y la bici vuelve a ALQUILADA', async () => {
      await ocupar();
      outbox.eventos.length = 0;

      const resultado = await servicio.liberarAnclaje(evento());

      expect(resultado.value).toBe('APLICADO');
      expect(bicicleta.estado).toBe(EstadoBici.ALQUILADA);
      expect(estacion.anclajes.map((a) => a.bicicletaId)).not.toContain(
        BICICLETA_ID,
      );
      expect(await historial.findByBicicleta(BICICLETA_ID, GESTOR_ID)).toEqual(
        [],
      );
      expect(outbox.eventos).toHaveLength(1);
      const intento = await devoluciones.findByIdDeGestor(
        INTENTO_ID,
        GESTOR_ID,
      );
      expect(intento?.estado).toBe(EstadoDevolucion.ANULADA);
    });

    it('no toca la bici que ancló un reintento: solo deshace su propio intento', async () => {
      // Intento 1: estaciones-bici no llega a anclarla (o prestamos no sabe si
      // lo hizo) y guarda LiberarAnclaje. Intento 2: la ancla bien.
      await ocupar({ intentoId: REINTENTO_ID });
      guardarBici.mockClear();

      const resultado = await servicio.liberarAnclaje(evento());

      expect(resultado.value).toBe('SIN_EFECTO');
      expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
      expect(estacion.anclajes.map((a) => a.bicicletaId)).toContain(
        BICICLETA_ID,
      );
      expect(
        await historial.findByBicicleta(BICICLETA_ID, GESTOR_ID),
      ).toHaveLength(1);
      expect(guardarBici).not.toHaveBeenCalled();
    });

    it('si llega antes que la petición de ocupar, anula el intento y la petición se rechaza', async () => {
      const resultado = await servicio.liberarAnclaje(evento());
      const tardia = await ocupar();

      expect(resultado.value).toBe('SIN_EFECTO');
      expect(tardia.value).toBeInstanceOf(DevolucionAnuladaError);
      expect(bicicleta.estado).toBe(EstadoBici.ALQUILADA);
      expect(guardarBici).not.toHaveBeenCalled();
      expect(await eventosProcesados.yaProcesado(EVENTO_ID)).toBe(true);
    });

    it('otro LiberarAnclaje de un intento ya anulado no hace nada', async () => {
      await ocupar();
      await servicio.liberarAnclaje(evento());
      guardarBici.mockClear();

      const guardarDevolucion = jest.spyOn(devoluciones, 'save');

      const resultado = await servicio.liberarAnclaje(
        evento({ idEvento: OTRO_EVENTO_ID }),
      );

      expect(resultado.value).toBe('SIN_EFECTO');
      expect(guardarBici).not.toHaveBeenCalled();
      expect(guardarDevolucion).not.toHaveBeenCalled();
    });

    it('si la bici ya no está en el anclaje, anula el intento sin tocar la bici', async () => {
      await ocupar();
      estacion.liberarBicicleta(BICICLETA_ID);
      guardarBici.mockClear();

      const resultado = await servicio.liberarAnclaje(evento());

      expect(resultado.value).toBe('SIN_EFECTO');
      expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
      expect(guardarBici).not.toHaveBeenCalled();
      const intento = await devoluciones.findByIdDeGestor(
        INTENTO_ID,
        GESTOR_ID,
      );
      expect(intento?.estado).toBe(EstadoDevolucion.ANULADA);
    });

    it('es idempotente: el mismo evento dos veces se aplica una', async () => {
      await ocupar();
      await servicio.liberarAnclaje(evento());
      const bloquear = jest.spyOn(bicicletas, 'findByIdDeGestorParaModificar');

      const resultado = await servicio.liberarAnclaje(evento());

      expect(resultado.value).toBe('REPETIDO');
      // Un repetido se descarta sin esperar el bloqueo de la bici.
      expect(bloquear).not.toHaveBeenCalled();
    });

    it('si otra entrega lo registró mientras esperaba, es REPETIDO', async () => {
      await ocupar();
      jest
        .spyOn(eventosProcesados, 'yaProcesado')
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true);

      const resultado = await servicio.liberarAnclaje(evento());

      expect(resultado.value).toBe('REPETIDO');
    });

    it('si no puede registrar el evento, no guarda nada', async () => {
      await ocupar();
      guardarBici.mockClear();
      jest.spyOn(eventosProcesados, 'registrar').mockResolvedValueOnce(false);

      const resultado = await servicio.liberarAnclaje(evento());

      expect(resultado.value).toBe('REPETIDO');
      expect(guardarBici).not.toHaveBeenCalled();
    });

    it('no toca la bici de otro gestor', async () => {
      await ocupar();

      const resultado = await servicio.liberarAnclaje(
        evento({ gestorId: OTRO_GESTOR_ID }),
      );

      expect(resultado.value).toBe('SIN_EFECTO');
      expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
      // Tampoco deja un intento anulado a nombre del otro gestor.
      expect(
        await devoluciones.findByIdDeGestor(INTENTO_ID, OTRO_GESTOR_ID),
      ).toBeNull();
    });

    it('no encuentra la estación del intento si ya no existe', async () => {
      await ocupar();
      await estaciones.remove(estacion.id.value);

      const resultado = await servicio.liberarAnclaje(evento());

      expect(resultado.value).toBeInstanceOf(EstacionNoEncontradaError);
    });
  });
});
