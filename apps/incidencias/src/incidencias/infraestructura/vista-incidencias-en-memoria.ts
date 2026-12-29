import {
  FiltrosIncidencias,
  ResumenIncidencia,
  VistaIncidencias,
} from '../aplicacion/vista-incidencias';

/** Modelo de lectura en memoria, para las pruebas. La aplicación usa MongoDB. */
export class VistaIncidenciasEnMemoria extends VistaIncidencias {
  private readonly resumenes = new Map<string, ResumenIncidencia>();

  guardar(resumen: ResumenIncidencia): Promise<void> {
    this.resumenes.set(resumen.id, { ...resumen });
    return Promise.resolve();
  }

  listarDeGestor(
    gestorId: string,
    { estado, tipo }: FiltrosIncidencias = {},
  ): Promise<ResumenIncidencia[]> {
    return Promise.resolve(
      [...this.resumenes.values()]
        .filter(
          (resumen) =>
            resumen.gestorId === gestorId &&
            (estado === undefined || resumen.estado === estado) &&
            (tipo === undefined || resumen.tipo === tipo),
        )
        .sort((a, b) => b.creadaEn.getTime() - a.creadaEn.getTime()),
    );
  }

  vaciar(): Promise<void> {
    this.resumenes.clear();
    return Promise.resolve();
  }
}
