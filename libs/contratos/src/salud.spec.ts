import { RUTA_SALUD } from './salud';
import { SERVICIOS, urlServicio } from './servicios';

describe('RUTA_SALUD', () => {
  it('forma la URL de salud de cada servicio', () => {
    expect(`${urlServicio(SERVICIOS.PRESTAMOS, {})}/${RUTA_SALUD}`).toBe(
      'http://localhost:3003/salud',
    );
  });
});
