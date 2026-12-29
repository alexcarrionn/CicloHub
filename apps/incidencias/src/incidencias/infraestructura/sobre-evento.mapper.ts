import { NombreEventoIntegracion } from '@app/contratos';

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null;
}

/**
 * Comprueba el sobre común de los eventos de integración y lo abre. Si no
 * cumple el contrato lanza un error, para que el mensaje acabe en la DLQ.
 */
export function leerSobre<T extends object>(
  payload: unknown,
  tipo: NombreEventoIntegracion,
  camposTexto: (keyof T & string)[],
): { idEvento: string; ocurridoEn: Date; datos: T } {
  if (
    !esObjeto(payload) ||
    typeof payload.idEvento !== 'string' ||
    typeof payload.ocurridoEn !== 'string' ||
    !esObjeto(payload.datos)
  ) {
    throw new Error(`${tipo} sin el formato de EventoIntegracion`);
  }
  const { idEvento, datos } = payload;

  const ocurridoEn = new Date(payload.ocurridoEn);
  if (Number.isNaN(ocurridoEn.getTime())) {
    throw new Error(`${tipo} ${idEvento} con fecha no válida`);
  }
  const campoMal = camposTexto.find(
    (campo) => typeof datos[campo] !== 'string',
  );
  if (campoMal !== undefined) {
    throw new Error(`${tipo} ${idEvento} sin el campo de texto ${campoMal}`);
  }

  return { idEvento, ocurridoEn, datos: datos as T };
}
