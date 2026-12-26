const ZONA_HORARIA_MADRID = 'Europe/Madrid';

const FORMATEADOR_MADRID = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONA_HORARIA_MADRID,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

interface FechaLocalMadrid {
  anio: number;
  mes: number;
  dia: number;
  hora: number;
  minuto: number;
  segundo: number;
}

export interface PeriodoUso {
  /** Inicio incluido del periodo. */
  desde: Date;
  /** Fin excluido del periodo. */
  hasta: Date;
}

/** Calcula las ventanas de cómputo en hora local de Madrid, incluidos DST. */
export class PeriodoUsoMadrid {
  /** Día natural local, desde las 00:00 hasta las 00:00 del día siguiente. */
  static diario(ahora: Date): PeriodoUso {
    const fechaLocal = PeriodoUsoMadrid.fechaLocal(ahora);
    const diaSiguiente = PeriodoUsoMadrid.sumarDias(fechaLocal, 1);
    return {
      desde: PeriodoUsoMadrid.aInstanteUtc({
        ...fechaLocal,
        hora: 0,
        minuto: 0,
        segundo: 0,
      }),
      hasta: PeriodoUsoMadrid.aInstanteUtc({
        ...diaSiguiente,
        hora: 0,
        minuto: 0,
        segundo: 0,
      }),
    };
  }

  /** Semana local de lunes a lunes; el extremo final no se incluye. */
  static semanal(ahora: Date): PeriodoUso {
    const fechaLocal = PeriodoUsoMadrid.fechaLocal(ahora);
    const diaSemana = new Date(
      Date.UTC(fechaLocal.anio, fechaLocal.mes - 1, fechaLocal.dia),
    ).getUTCDay();
    const diasDesdeLunes = (diaSemana + 6) % 7;
    const lunes = PeriodoUsoMadrid.sumarDias(fechaLocal, -diasDesdeLunes);
    const lunesSiguiente = PeriodoUsoMadrid.sumarDias(lunes, 7);

    return {
      desde: PeriodoUsoMadrid.aInstanteUtc({
        ...lunes,
        hora: 0,
        minuto: 0,
        segundo: 0,
      }),
      hasta: PeriodoUsoMadrid.aInstanteUtc({
        ...lunesSiguiente,
        hora: 0,
        minuto: 0,
        segundo: 0,
      }),
    };
  }

  private static fechaLocal(fecha: Date): FechaLocalMadrid {
    const partes = FORMATEADOR_MADRID.formatToParts(fecha);
    const valor = (tipo: Intl.DateTimeFormatPartTypes): number =>
      Number(partes.find((parte) => parte.type === tipo)?.value);

    return {
      anio: valor('year'),
      mes: valor('month'),
      dia: valor('day'),
      hora: valor('hour'),
      minuto: valor('minute'),
      segundo: valor('second'),
    };
  }

  /** Convierte una fecha/hora local de Madrid a UTC iterando su desfase. */
  private static aInstanteUtc(fechaLocal: FechaLocalMadrid): Date {
    const objetivoUtc = Date.UTC(
      fechaLocal.anio,
      fechaLocal.mes - 1,
      fechaLocal.dia,
      fechaLocal.hora,
      fechaLocal.minuto,
      fechaLocal.segundo,
    );
    let candidato = objetivoUtc;

    for (let intento = 0; intento < 3; intento += 1) {
      const local = PeriodoUsoMadrid.fechaLocal(new Date(candidato));
      const representacionUtc = Date.UTC(
        local.anio,
        local.mes - 1,
        local.dia,
        local.hora,
        local.minuto,
        local.segundo,
      );
      const desfase = representacionUtc - candidato;
      const siguiente = objetivoUtc - desfase;
      if (siguiente === candidato) {
        return new Date(candidato);
      }
      candidato = siguiente;
    }

    return new Date(candidato);
  }

  private static sumarDias(
    fecha: Pick<FechaLocalMadrid, 'anio' | 'mes' | 'dia'>,
    dias: number,
  ): Pick<FechaLocalMadrid, 'anio' | 'mes' | 'dia'> {
    const siguiente = new Date(
      Date.UTC(fecha.anio, fecha.mes - 1, fecha.dia + dias),
    );
    return {
      anio: siguiente.getUTCFullYear(),
      mes: siguiente.getUTCMonth() + 1,
      dia: siguiente.getUTCDate(),
    };
  }
}
