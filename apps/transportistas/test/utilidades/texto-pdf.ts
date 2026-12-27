import { promisify } from 'node:util';
import { inflate } from 'node:zlib';

const descomprimir = promisify(inflate);

/** Descomprime un flujo del PDF. Si no es Deflate (una imagen), da `null`. */
async function descomprimirFlujo(flujo: string): Promise<string | null> {
  try {
    const contenido = await descomprimir(Buffer.from(flujo, 'latin1'));
    return contenido.toString('latin1');
  } catch {
    return null;
  }
}

function lineasDeTexto(pagina: string): string[] {
  return [...pagina.matchAll(/\[([^\]]*)\]\s*TJ/g)].map((instruccion) =>
    (instruccion[1].match(/<([0-9a-fA-F]*)>/g) ?? [])
      .map((trozo) => Buffer.from(trozo.slice(1, -1), 'hex').toString('latin1'))
      .join(''),
  );
}

/**
 * Saca el texto de un PDF hecho con PDFKit para comprobar en las pruebas que
 * lleva los datos. PDFKit comprime cada página con Deflate y escribe el texto
 * de las fuentes estándar como hexadecimal en WinAnsi (`[<486f6c61>] TJ`).
 * Devuelve una línea por cada instrucción de texto.
 */
export async function textoDelPdf(pdf: Buffer): Promise<string[]> {
  const flujos = [
    ...pdf.toString('latin1').matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g),
  ].map((flujo) => flujo[1]);
  const paginas = await Promise.all(flujos.map(descomprimirFlujo));
  return paginas
    .filter((pagina): pagina is string => pagina !== null)
    .flatMap(lineasDeTexto);
}
