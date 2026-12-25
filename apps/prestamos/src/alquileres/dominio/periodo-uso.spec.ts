import { PeriodoUsoMadrid } from './periodo-uso';

describe('PeriodoUsoMadrid (calendario local y cambios de horario)', () => {
  it('calcula el día natural de invierno desde medianoche de Madrid', () => {
    const periodo = PeriodoUsoMadrid.diario(
      new Date('2026-01-15T11:30:00.000Z'),
    );

    expect(periodo).toEqual({
      desde: new Date('2026-01-14T23:00:00.000Z'),
      hasta: new Date('2026-01-15T23:00:00.000Z'),
    });
  });

  it('calcula un día de 23 horas al comenzar el horario de verano', () => {
    const periodo = PeriodoUsoMadrid.diario(
      new Date('2026-03-29T10:00:00.000Z'),
    );

    expect(periodo).toEqual({
      desde: new Date('2026-03-28T23:00:00.000Z'),
      hasta: new Date('2026-03-29T22:00:00.000Z'),
    });
  });

  it('calcula un día de 25 horas al terminar el horario de verano', () => {
    const periodo = PeriodoUsoMadrid.diario(
      new Date('2026-10-25T10:00:00.000Z'),
    );

    expect(periodo).toEqual({
      desde: new Date('2026-10-24T22:00:00.000Z'),
      hasta: new Date('2026-10-25T23:00:00.000Z'),
    });
  });

  it('considera lunes a domingo en hora de Madrid para la semana', () => {
    const domingo = PeriodoUsoMadrid.semanal(
      new Date('2026-12-27T22:59:00.000Z'),
    );
    const lunes = PeriodoUsoMadrid.semanal(
      new Date('2026-12-27T23:00:00.000Z'),
    );

    expect(domingo).toEqual({
      desde: new Date('2026-12-20T23:00:00.000Z'),
      hasta: new Date('2026-12-27T23:00:00.000Z'),
    });
    expect(lunes).toEqual({
      desde: new Date('2026-12-27T23:00:00.000Z'),
      hasta: new Date('2027-01-03T23:00:00.000Z'),
    });
  });
});
