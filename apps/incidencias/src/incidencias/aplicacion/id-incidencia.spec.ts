import {
  idIncidenciaDeAveria,
  idIncidenciaDeEstacionLlena,
} from './id-incidencia';

describe('idIncidenciaDeAveria', () => {
  it('el mismo evento da siempre el mismo id', () => {
    const idEvento = '0b7c1f9a-3d2e-4f5a-8b6c-7d8e9f0a1b2c';

    expect(
      idIncidenciaDeAveria(idEvento).equals(idIncidenciaDeAveria(idEvento)),
    ).toBe(true);
  });

  it('eventos distintos dan ids distintos', () => {
    expect(
      idIncidenciaDeAveria('0b7c1f9a-3d2e-4f5a-8b6c-7d8e9f0a1b2c').equals(
        idIncidenciaDeAveria('1c8d2a0b-4e3f-4a6b-9c7d-8e9f0a1b2c3d'),
      ),
    ).toBe(false);
  });

  it('es un UUID versión 5 con el espacio de nombres de incidencias', () => {
    // Valor fijo: si cambia el espacio de nombres, esta prueba avisa de que
    // las averías ya procesadas darían otro id y se podrían duplicar.
    expect(
      idIncidenciaDeAveria('0b7c1f9a-3d2e-4f5a-8b6c-7d8e9f0a1b2c').value,
    ).toBe('7253387a-3a0a-5090-9927-2ed387e1c3cc');
  });

  describe('idIncidenciaDeEstacionLlena', () => {
    const ID = '0b7c1f9a-3d2e-4f5a-8b6c-7d8e9f0a1b2c';

    it('la misma estación da siempre la misma incidencia', () => {
      expect(
        idIncidenciaDeEstacionLlena(ID).equals(idIncidenciaDeEstacionLlena(ID)),
      ).toBe(true);
    });

    // El prefijo separa los dos tipos: aunque un id de estación coincida con
    // el id de un evento de avería, las incidencias no se pisan.
    it('no coincide con la incidencia de una avería con el mismo id', () => {
      expect(
        idIncidenciaDeEstacionLlena(ID).equals(idIncidenciaDeAveria(ID)),
      ).toBe(false);
    });
  });
});
