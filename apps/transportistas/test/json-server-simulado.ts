import { of } from 'rxjs';
import type { TransportistaPersistencia } from '../src/transportistas/infraestructura/transportista-persistencia.mapper';

/** Doble de HttpService: guarda las cuentas en memoria, como json-server. */
export function crearJsonServerSimulado() {
  const transportistas: TransportistaPersistencia[] = [];

  return {
    transportistas,
    get: (_ruta: string, { params }: { params: { email: string } }) =>
      of({
        data: transportistas.filter(({ email }) => email === params.email),
      }),
    post: (_ruta: string, datos: TransportistaPersistencia) => {
      const creado = { ...datos };
      transportistas.push(creado);
      return of({ data: creado });
    },
  };
}
