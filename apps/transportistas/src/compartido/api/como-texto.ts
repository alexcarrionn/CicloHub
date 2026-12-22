/** Lo que llega en el cuerpo puede faltar o no ser texto: cuenta como vacío. */
export function comoTexto(valor: unknown): string {
  return typeof valor === 'string' ? valor : '';
}
