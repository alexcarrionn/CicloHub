import { Injectable } from '@nestjs/common';
import { Either, left, right, UniqueEntityID } from '@app/shared';
import { BicicletaAlquilable } from '../dominio/bicicleta-alquilable';
import { BicicletaProyeccionNoEncontradaError } from '../dominio/errores/bicicleta-proyeccion-no-encontrada.error';
import { EstadoBicicletaAlquilable } from '../dominio/estado-bicicleta-alquilable';
import { LimitesUso } from '../dominio/limites-uso';
import { TransaccionAlquileres } from './transaccion-alquileres';
import {
  EventoBicicletaDadaDeAlta,
  EventoEstadoBicicletaCambiado,
  EventoGestorAutorizado,
  EventoLimitesGestorCambiados,
  ResultadoProyeccion,
  ServicioProyeccionesAlquileres,
} from './servicio-proyecciones-alquileres';

@Injectable()
export class ServicioProyeccionesAlquileresImpl extends ServicioProyeccionesAlquileres {
  constructor(private readonly transaccion: TransaccionAlquileres) {
    super();
  }

  registrarBicicletaDadaDeAlta(
    evento: EventoBicicletaDadaDeAlta,
  ): Promise<ResultadoProyeccion> {
    return this.transaccion.ejecutar(
      async ({ bicicletas, eventosProcesados }) => {
        const nuevo = await eventosProcesados.registrar(evento);
        if (!nuevo) {
          return 'REPETIDO';
        }

        await bicicletas.crearSiNoExiste(
          BicicletaAlquilable.reconstruir(
            {
              gestorId: evento.gestorId,
              estado: EstadoBicicletaAlquilable.DISPONIBLE,
            },
            UniqueEntityID.create(evento.bicicletaId),
          ),
        );
        return 'PROCESADO';
      },
    );
  }

  cambiarEstadoBicicleta(
    evento: EventoEstadoBicicletaCambiado,
  ): Promise<
    Either<BicicletaProyeccionNoEncontradaError, ResultadoProyeccion>
  > {
    return this.transaccion.ejecutar(
      async ({ bicicletas, eventosProcesados }) => {
        const bicicleta = await bicicletas.findByIdDeGestorParaModificar(
          evento.bicicletaId,
          evento.gestorId,
        );
        if (bicicleta === null) {
          return left(BicicletaProyeccionNoEncontradaError.create());
        }

        const nuevo = await eventosProcesados.registrar(evento);
        if (!nuevo) {
          return right('REPETIDO');
        }

        bicicleta.cambiarEstado(evento.estadoNuevo);
        await bicicletas.guardar(bicicleta);
        return right('PROCESADO');
      },
    );
  }

  registrarGestorAutorizado(
    evento: EventoGestorAutorizado,
  ): Promise<ResultadoProyeccion> {
    return this.transaccion.ejecutar(
      async ({ limitesUso, eventosProcesados }) => {
        const nuevo = await eventosProcesados.registrar(evento);
        if (!nuevo) {
          return 'REPETIDO';
        }

        await limitesUso.guardarSiNoExiste(
          evento.gestorId,
          LimitesUso.sinLimite(),
        );
        return 'PROCESADO';
      },
    );
  }

  cambiarLimitesGestor(
    evento: EventoLimitesGestorCambiados,
  ): Promise<ResultadoProyeccion> {
    return this.transaccion.ejecutar(
      async ({ limitesUso, eventosProcesados }) => {
        const nuevo = await eventosProcesados.registrar(evento);
        if (!nuevo) {
          return 'REPETIDO';
        }

        await limitesUso.guardar(evento.gestorId, evento.limites);
        return 'PROCESADO';
      },
    );
  }
}
