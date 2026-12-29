import { of, throwError } from 'rxjs';
import type { InscripcionJson } from '../src/informes/infraestructura/repositorio-actividad-json-server';
import type { TransportistaPersistencia } from '../src/transportistas/infraestructura/transportista-persistencia.mapper';

type Fila = TransportistaPersistencia | InscripcionJson;

/** Doble de HttpService: guarda los datos en memoria, como json-server. */
export function crearJsonServerSimulado() {
  const transportistas: TransportistaPersistencia[] = [];
  const inscripciones: InscripcionJson[] = [];
  const colecciones: Record<string, Fila[]> = { transportistas, inscripciones };
  const partes = (ruta: string) => ruta.split('/').slice(1);

  return {
    transportistas,
    inscripciones,
    get: (ruta: string, { params }: { params: Record<string, string> }) =>
      of({
        data: colecciones[partes(ruta)[0]].filter((fila) =>
          Object.entries(params).every(
            ([campo, valor]) => fila[campo as keyof Fila] === valor,
          ),
        ),
      }),
    post: (ruta: string, datos: Fila) => {
      const filas = colecciones[partes(ruta)[0]];
      if (datos.id !== undefined && filas.some(({ id }) => id === datos.id)) {
        return throwError(() => new Error('Insert failed, duplicate id'));
      }
      const creado = { ...datos };
      filas.push(creado);
      return of({ data: creado });
    },
    delete: (ruta: string) => {
      const [coleccion, id] = partes(ruta);
      const filas = colecciones[coleccion];
      const indice = filas.findIndex(
        (fila) => fila.id === decodeURIComponent(id),
      );
      filas.splice(indice, 1);
      return of({ data: {} });
    },
  };
}
