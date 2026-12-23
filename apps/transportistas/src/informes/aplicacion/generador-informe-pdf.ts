import type { Readable } from 'node:stream';
import type { Idioma } from '../../idioma';
import type { InformeTransportista } from '../dominio/informe-transportista';

/** Puerto que convierte un informe en un PDF ya terminado (`doc.end()` hecho). */
export abstract class GeneradorInformePdf {
  abstract generar(
    informe: InformeTransportista,
    idioma: Idioma,
  ): Promise<Readable>;
}
