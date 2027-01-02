import { ZONA_HORARIA_CICLOHUB } from '../zona-horaria';

export interface TrasladosDelMes {
  /** Mes en formato `AAAA-MM`. */
  readonly mes: string;
  readonly total: number;
}

interface TrasladoConFecha {
  readonly fecha: Date;
}

const formateadorMes = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA_CICLOHUB,
  year: 'numeric',
  month: '2-digit',
});

function mesDe(fecha: Date): string {
  const partes = formateadorMes.formatToParts(fecha);
  const anio = partes.find((parte) => parte.type === 'year')?.value;
  const mes = partes.find((parte) => parte.type === 'month')?.value;
  return `${anio}-${mes}`;
}

function mesSiguiente(mes: string): string {
  const [anio, numeroMes] = mes.split('-').map(Number);
  return numeroMes === 12
    ? `${anio + 1}-01`
    : `${anio}-${String(numeroMes + 1).padStart(2, '0')}`;
}

/**
 * Cuenta los traslados de cada mes en hora de Madrid, del primero al último
 * con actividad y sin huecos: un mes sin traslados sale con 0 para que la
 * gráfica no se salte meses.
 */
export function agruparTrasladosPorMes(
  traslados: readonly TrasladoConFecha[],
): readonly TrasladosDelMes[] {
  const totales = new Map<string, number>();
  traslados.forEach((traslado) => {
    const mes = mesDe(traslado.fecha);
    totales.set(mes, (totales.get(mes) ?? 0) + 1);
  });
  if (totales.size === 0) {
    return [];
  }

  const meses = [...totales.keys()].sort();
  const ultimo = meses[meses.length - 1];
  const resultado: TrasladosDelMes[] = [];
  for (let mes = meses[0]; mes <= ultimo; mes = mesSiguiente(mes)) {
    resultado.push({ mes, total: totales.get(mes) ?? 0 });
  }
  return resultado;
}
