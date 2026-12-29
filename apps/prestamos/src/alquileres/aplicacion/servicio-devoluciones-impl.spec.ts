import type { SolicitudOcuparAnclaje } from '@app/contratos';
import { Either, left, right } from '@app/shared';
import { Logger } from '@nestjs/common';
import { Alquiler, MINUTOS_EXTRA_ESTACION_LLENA } from '../dominio/alquiler';
import { AlquilerActivoNoEncontradoError } from '../dominio/errores/alquiler-activo-no-encontrado.error';
import { BicicletaNoDevolvibleError } from '../dominio/errores/bicicleta-no-devolvible.error';
import { DatosDevolucionNoValidosError } from '../dominio/errores/datos-devolucion-no-validos.error';
import { EstacionLlenaError } from '../dominio/errores/estacion-llena.error';
import { AveriaReportadaEvent } from '../dominio/eventos/averia-reportada.event';
import { BicicletaDevueltaEvent } from '../dominio/eventos/bicicleta-devuelta.event';
import { LiberarAnclajeEvent } from '../dominio/eventos/liberar-anclaje.event';
import { RepositorioAlquileresEnMemoria } from '../infraestructura/repositorio-alquileres-en-memoria';
import { RepositorioBicicletasAlquilablesEnMemoria } from '../infraestructura/repositorio-bicicletas-alquilables-en-memoria';
import { RepositorioLimitesUsoEnMemoria } from '../infraestructura/repositorio-limites-uso-en-memoria';
import { TransaccionAlquileresEnMemoria } from '../infraestructura/transaccion-alquileres-en-memoria';
import { EstacionesNoDisponiblesError } from './errores/estaciones-no-disponibles.error';
import { ErrorOcupacionAnclaje, OcupacionAnclajes } from './ocupacion-anclajes';
import { SolicitudDevolucion } from './servicio-devoluciones';
import { ServicioDevolucionesImpl } from './servicio-devoluciones-impl';

const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const USUARIO_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const OTRO_USUARIO_ID = '7f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const ESTACION_ID = '2a7c1e44-9b0d-4f3e-8c21-5d6e7f8a9b0c';
const NO_EXISTE = '0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c';
const INICIO = new Date('2026-12-28T10:00:00.000Z');
const AHORA = new Date('2026-12-28T10:25:00.000Z');
const TOKEN = 'token-del-usuario';

/** Doble del puerto: responde lo que diga cada prueba y guarda las llamadas. */
class OcupacionAnclajesFalsa extends OcupacionAnclajes {
  respuesta: Either<ErrorOcupacionAnclaje, void> = right(undefined);

  readonly llamadas: {
    solicitud: SolicitudOcuparAnclaje;
    credencial: string;
  }[] = [];

  ocupar(
    solicitud: SolicitudOcuparAnclaje,
    credencial: string,
  ): Promise<Either<ErrorOcupacionAnclaje, void>> {
    this.llamadas.push({ solicitud, credencial });
    return Promise.resolve(this.respuesta);
  }
}

describe('ServicioDevolucionesImpl (E3-72)', () => {
  let alquileres: RepositorioAlquileresEnMemoria;
  let transaccion: TransaccionAlquileresEnMemoria;
  let ocupacion: OcupacionAnclajesFalsa;
  let servicio: ServicioDevolucionesImpl;
  let alquiler: Alquiler;

  beforeEach(async () => {
    alquileres = new RepositorioAlquileresEnMemoria();
    transaccion = new TransaccionAlquileresEnMemoria({
      alquileres,
      bicicletas: new RepositorioBicicletasAlquilablesEnMemoria(),
      limitesUso: new RepositorioLimitesUsoEnMemoria(),
    });
    ocupacion = new OcupacionAnclajesFalsa();
    servicio = new ServicioDevolucionesImpl(transaccion, ocupacion, {
      ahora: () => AHORA,
    });
    alquiler = Alquiler.iniciar({
      bicicletaId: BICICLETA_ID,
      usuarioId: USUARIO_ID,
      gestorId: GESTOR_ID,
      inicio: INICIO,
    }).value as Alquiler;
    alquiler.pullDomainEvents();
    await alquileres.guardar(alquiler);
  });

  const devolver = (cambios: Partial<SolicitudDevolucion> = {}) =>
    servicio.devolver({
      alquilerId: alquiler.id.value,
      usuarioId: USUARIO_ID,
      gestorId: GESTOR_ID,
      estacionId: ESTACION_ID,
      credencial: TOKEN,
      ...cambios,
    });

  it('ancla la bici con el token del usuario, cierra el alquiler y guarda BicicletaDevuelta', async () => {
    const resultado = await devolver();

    expect(resultado.isRight()).toBe(true);
    expect(ocupacion.llamadas).toEqual([
      {
        solicitud: {
          intentoId: expect.any(String) as string,
          alquilerId: alquiler.id.value,
          bicicletaId: BICICLETA_ID,
          estacionId: ESTACION_ID,
          averiada: false,
        },
        credencial: TOKEN,
      },
    ]);
    expect(alquiler.fin).toEqual(AHORA);
    expect(alquiler.estacionFinId).toBe(ESTACION_ID);
    expect(transaccion.outbox.eventos).toHaveLength(1);
    expect(transaccion.outbox.eventos[0]).toBeInstanceOf(
      BicicletaDevueltaEvent,
    );
  });

  it('con avería pide el anclaje como averiada y guarda también AveriaReportada', async () => {
    await devolver({ descripcionAveria: 'Rueda pinchada' });

    expect(ocupacion.llamadas[0].solicitud.averiada).toBe(true);
    expect(transaccion.outbox.eventos.map((e) => e.constructor)).toEqual([
      BicicletaDevueltaEvent,
      AveriaReportadaEvent,
    ]);
  });

  it.each([
    ['no existe', { alquilerId: NO_EXISTE }],
    ['es de otro usuario', { usuarioId: OTRO_USUARIO_ID }],
    ['es de otro gestor', { gestorId: OTRO_GESTOR_ID }],
  ])(
    'sin alquiler activo (%s) responde AlquilerActivoNoEncontrado y no llama a estaciones-bici',
    async (_, cambios) => {
      const resultado = await devolver(cambios);

      expect(resultado.value).toBeInstanceOf(AlquilerActivoNoEncontradoError);
      expect(ocupacion.llamadas).toEqual([]);
    },
  );

  it('no devuelve un alquiler ya cerrado', async () => {
    await devolver();
    ocupacion.llamadas.length = 0;

    const resultado = await devolver();

    expect(resultado.value).toBeInstanceOf(AlquilerActivoNoEncontradoError);
    expect(ocupacion.llamadas).toEqual([]);
  });

  it('con datos no válidos no llega a ocupar el anclaje', async () => {
    const resultado = await devolver({ descripcionAveria: '   ' });

    expect(resultado.value).toBeInstanceOf(DatosDevolucionNoValidosError);
    expect(ocupacion.llamadas).toEqual([]);
    expect(alquiler.estaActivo()).toBe(true);
  });

  it('con la estación llena deja el alquiler abierto con 2 horas extra', async () => {
    ocupacion.respuesta = left(EstacionLlenaError.create());
    const actualizar = jest.spyOn(alquileres, 'actualizar');

    const resultado = await devolver();

    expect(resultado.value).toBeInstanceOf(EstacionLlenaError);
    expect(alquiler.estaActivo()).toBe(true);
    expect(alquiler.minutosExtra).toBe(MINUTOS_EXTRA_ESTACION_LLENA);
    // El repositorio en memoria devuelve el mismo objeto: sin guardarlo, en
    // PostgreSQL las 2 horas extra se perderían.
    expect(actualizar).toHaveBeenCalledWith(alquiler);
    expect(transaccion.outbox.eventos).toEqual([]);
  });

  it('la segunda estación llena no vuelve a guardar el alquiler', async () => {
    ocupacion.respuesta = left(EstacionLlenaError.create());
    await devolver();
    const actualizar = jest.spyOn(alquileres, 'actualizar');

    await devolver();

    expect(actualizar).not.toHaveBeenCalled();
    expect(alquiler.minutosExtra).toBe(MINUTOS_EXTRA_ESTACION_LLENA);
  });

  it('si el alquiler se cierra mientras la estación responde llena, no hace nada', async () => {
    ocupacion.respuesta = left(EstacionLlenaError.create());
    jest
      .spyOn(alquileres, 'findActivoDeUsuarioParaModificar')
      .mockResolvedValueOnce(alquiler)
      .mockResolvedValueOnce(null);

    const resultado = await devolver();

    expect(resultado.value).toBeInstanceOf(EstacionLlenaError);
    expect(alquiler.minutosExtra).toBe(0);
  });

  it('devuelve el error de estaciones-bici sin compensar ni tocar el alquiler', async () => {
    ocupacion.respuesta = left(BicicletaNoDevolvibleError.create());

    const resultado = await devolver();

    expect(resultado.value).toBeInstanceOf(BicicletaNoDevolvibleError);
    expect(alquiler.estaActivo()).toBe(true);
    // Las 2 horas extra son solo para la estación llena.
    expect(alquiler.minutosExtra).toBe(0);
    expect(transaccion.outbox.eventos).toEqual([]);
  });

  it('si estaciones-bici no responde, guarda LiberarAnclaje por si llegó a anclarla', async () => {
    ocupacion.respuesta = left(EstacionesNoDisponiblesError.create());
    const avisar = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    const resultado = await devolver();

    expect(resultado.value).toBeInstanceOf(EstacionesNoDisponiblesError);
    expect(alquiler.estaActivo()).toBe(true);
    expect(alquiler.minutosExtra).toBe(0);
    // En el log va el id del alquiler, nunca datos del usuario.
    expect(avisar).toHaveBeenCalledWith(
      `Se pide liberar el anclaje del alquiler ${alquiler.id.value}`,
    );
    expect(transaccion.outbox.eventos).toEqual([
      new LiberarAnclajeEvent(
        ocupacion.llamadas[0].solicitud.intentoId,
        alquiler.id.value,
        BICICLETA_ID,
        ESTACION_ID,
        GESTOR_ID,
        AHORA,
      ),
    ]);
  });

  it('cada intento lleva su id y LiberarAnclaje lleva el del intento que falló', async () => {
    ocupacion.respuesta = left(EstacionesNoDisponiblesError.create());
    await devolver();
    ocupacion.respuesta = left(EstacionesNoDisponiblesError.create());
    await devolver();

    const [primero, segundo] = ocupacion.llamadas.map(
      ({ solicitud }) => solicitud.intentoId,
    );
    expect(primero).not.toBe(segundo);
    expect(
      transaccion.outbox.eventos.map(
        (evento) => (evento as LiberarAnclajeEvent).intentoId,
      ),
    ).toEqual([primero, segundo]);
  });

  it('si falla el cierre tras anclar la bici, guarda LiberarAnclaje y relanza el error', async () => {
    jest
      .spyOn(alquileres, 'actualizar')
      .mockRejectedValueOnce(new Error('base de datos caída'));

    await expect(devolver()).rejects.toThrow('base de datos caída');

    expect(transaccion.outbox.eventos).toHaveLength(1);
    expect(transaccion.outbox.eventos[0]).toBeInstanceOf(LiberarAnclajeEvent);
  });

  it('si otra petición cierra el alquiler tras anclar la bici, compensa y responde 404', async () => {
    jest
      .spyOn(alquileres, 'findActivoDeUsuarioParaModificar')
      .mockResolvedValueOnce(alquiler)
      .mockResolvedValueOnce(null);

    const resultado = await devolver();

    expect(resultado.value).toBeInstanceOf(AlquilerActivoNoEncontradoError);
    expect(transaccion.outbox.eventos).toHaveLength(1);
    expect(transaccion.outbox.eventos[0]).toBeInstanceOf(LiberarAnclajeEvent);
  });
});
