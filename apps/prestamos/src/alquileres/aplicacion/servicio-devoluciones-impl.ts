import { Injectable, Logger } from '@nestjs/common';
import { Either, left, right, UniqueEntityID } from '@app/shared';
import { Alquiler } from '../dominio/alquiler';
import { AlquilerActivoNoEncontradoError } from '../dominio/errores/alquiler-activo-no-encontrado.error';
import { EstacionLlenaError } from '../dominio/errores/estacion-llena.error';
import { LiberarAnclajeEvent } from '../dominio/eventos/liberar-anclaje.event';
import { EstacionesNoDisponiblesError } from './errores/estaciones-no-disponibles.error';
import { OcupacionAnclajes } from './ocupacion-anclajes';
import { Reloj } from './reloj';
import {
  ErrorDevolver,
  ServicioDevoluciones,
  SolicitudDevolucion,
} from './servicio-devoluciones';
import { TransaccionAlquileres } from './transaccion-alquileres';

/**
 * Devolución en tres pasos, porque la llamada a estaciones-bici no puede ir
 * dentro de una transacción de prestamos:
 * 1. Se lee el alquiler activo y se comprueban los datos.
 * 2. estaciones-bici ancla la bici (o dice que la estación está llena).
 * 3. Se cierra el alquiler y se guardan sus eventos en el Outbox.
 * Si el paso 3 falla, o no se sabe cómo acabó el 2, se guarda `LiberarAnclaje`
 * para que estaciones-bici deshaga el paso 2 (compensación).
 */
/** Lo que hace falta para compensar un intento concreto. */
interface IntentoDevolucion {
  intentoId: string;
  bicicletaId: string;
}

@Injectable()
export class ServicioDevolucionesImpl extends ServicioDevoluciones {
  private readonly logger = new Logger(ServicioDevolucionesImpl.name);

  constructor(
    private readonly transaccion: TransaccionAlquileres,
    private readonly ocupacion: OcupacionAnclajes,
    private readonly reloj: Reloj,
  ) {
    super();
  }

  async devolver(
    solicitud: SolicitudDevolucion,
  ): Promise<Either<ErrorDevolver, Alquiler>> {
    const leido = await this.transaccion.ejecutar(({ alquileres }) =>
      alquileres.findActivoDeUsuarioParaModificar(solicitud),
    );
    if (leido === null) {
      return left(AlquilerActivoNoEncontradoError.create());
    }
    // Antes de ocupar el anclaje: así un dato no válido no deja una bici
    // anclada que luego habría que liberar.
    const prueba = leido.comprobarDevolucion(this.datosDevolucion(solicitud));
    if (prueba.isLeft()) {
      return left(prueba.value);
    }

    // Un id nuevo por intento: la compensación de este intento no debe tocar
    // un reintento posterior del usuario, que tiene el mismo alquilerId.
    const intento: IntentoDevolucion = {
      intentoId: UniqueEntityID.create().value,
      bicicletaId: leido.bicicletaId,
    };
    const ocupado = await this.ocupacion.ocupar(
      {
        intentoId: intento.intentoId,
        alquilerId: solicitud.alquilerId,
        bicicletaId: leido.bicicletaId,
        estacionId: solicitud.estacionId,
        averiada: solicitud.descripcionAveria !== undefined,
      },
      solicitud.credencial,
    );
    if (ocupado.isLeft()) {
      return this.trasNoOcupar(solicitud, intento, ocupado.value);
    }

    let cerrado: Either<ErrorDevolver, Alquiler>;
    try {
      cerrado = await this.cerrar(solicitud);
    } catch (error) {
      await this.compensar(solicitud, intento);
      throw error;
    }
    if (cerrado.isLeft()) {
      // Otra petición lo ha cerrado mientras tanto: esta bici no es suya.
      await this.compensar(solicitud, intento);
    }
    return cerrado;
  }

  private async trasNoOcupar(
    solicitud: SolicitudDevolucion,
    intento: IntentoDevolucion,
    error: ErrorDevolver,
  ): Promise<Either<ErrorDevolver, Alquiler>> {
    if (error instanceof EstacionLlenaError) {
      await this.concederTiempoExtra(solicitud);
    }
    if (error instanceof EstacionesNoDisponiblesError) {
      // No se sabe si estaciones-bici llegó a anclar la bici.
      await this.compensar(solicitud, intento);
    }
    return left(error);
  }

  private concederTiempoExtra(solicitud: SolicitudDevolucion): Promise<void> {
    return this.transaccion.ejecutar(async ({ alquileres }) => {
      const alquiler =
        await alquileres.findActivoDeUsuarioParaModificar(solicitud);
      if (alquiler === null) {
        return;
      }
      const concedido = alquiler.concederTiempoExtraPorEstacionLlena();
      if (concedido.isRight() && concedido.value) {
        await alquileres.actualizar(alquiler);
      }
    });
  }

  private cerrar(
    solicitud: SolicitudDevolucion,
  ): Promise<Either<ErrorDevolver, Alquiler>> {
    return this.transaccion.ejecutar(async ({ alquileres, outbox }) => {
      const alquiler =
        await alquileres.findActivoDeUsuarioParaModificar(solicitud);
      if (alquiler === null) {
        return left(AlquilerActivoNoEncontradoError.create());
      }
      const devuelto = alquiler.devolver(this.datosDevolucion(solicitud));
      // Inalcanzable hoy: los datos ya se validaron antes de ocupar el anclaje
      // y el alquiler está activo. Se deja por si el dominio añade reglas.
      // Stryker disable next-line ConditionalExpression,BlockStatement: mutante equivalente, ver comentario
      if (devuelto.isLeft()) {
        return left(devuelto.value);
      }
      await alquileres.actualizar(alquiler);
      await outbox.guardarEventos(alquiler.pullDomainEvents());
      return right(alquiler);
    });
  }

  private compensar(
    solicitud: SolicitudDevolucion,
    { intentoId, bicicletaId }: IntentoDevolucion,
  ): Promise<void> {
    this.logger.warn(
      `Se pide liberar el anclaje del alquiler ${solicitud.alquilerId}`,
    );
    return this.transaccion.ejecutar(async ({ alquileres, outbox }) => {
      // Bloquea el alquiler para que la secuencia del Outbox de la bici no
      // choque con otra transacción.
      await alquileres.findActivoDeUsuarioParaModificar(solicitud);
      await outbox.guardarEventos([
        new LiberarAnclajeEvent(
          intentoId,
          solicitud.alquilerId,
          bicicletaId,
          solicitud.estacionId,
          solicitud.gestorId,
          this.reloj.ahora(),
        ),
      ]);
    });
  }

  private datosDevolucion(solicitud: SolicitudDevolucion) {
    return {
      fin: this.reloj.ahora(),
      estacionId: solicitud.estacionId,
      descripcionAveria: solicitud.descripcionAveria,
    };
  }
}
