import type { Readable } from 'node:stream';
import type { Idioma } from '../../idioma';
import type { TransportistaEnSesion } from '../../sesion/transportista-en-sesion';

/** Puerto del caso de uso «generar mi informe en PDF». */
export abstract class ServicioInformes {
  /**
   * Lee la actividad del transportista y devuelve el PDF terminado. Primero
   * espera los datos y después crea el documento: si los datos fallan, lanza
   * `ActividadNoDisponibleError` y no se envía un PDF a medias.
   */
  abstract generarInforme(
    transportista: TransportistaEnSesion,
    idioma: Idioma,
  ): Promise<Readable>;
}
