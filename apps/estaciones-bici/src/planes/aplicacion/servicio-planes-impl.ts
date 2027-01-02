import { Injectable } from '@nestjs/common';
import {
  GestorAutorizadoRecibido,
  ResultadoRegistrarPlan,
  ServicioPlanes,
} from './servicio-planes';
import { TransaccionPlanes } from './transaccion-planes';

@Injectable()
export class ServicioPlanesImpl extends ServicioPlanes {
  constructor(private readonly transaccion: TransaccionPlanes) {
    super();
  }

  registrarGestorAutorizado(
    evento: GestorAutorizadoRecibido,
  ): Promise<ResultadoRegistrarPlan> {
    return this.transaccion.ejecutar(async ({ planes, eventosProcesados }) => {
      const nuevo = await eventosProcesados.registrar(evento);
      if (!nuevo) {
        return 'REPETIDO';
      }
      await planes.guardar(evento.gestorId, evento.plan);
      return 'REGISTRADO';
    });
  }
}
