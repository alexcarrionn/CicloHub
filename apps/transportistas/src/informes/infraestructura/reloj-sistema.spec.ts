import { RelojSistema } from './reloj-sistema';

describe('RelojSistema', () => {
  it('devuelve la fecha y hora actuales', () => {
    const antes = Date.now();

    const ahora = new RelojSistema().ahora().getTime();

    expect(ahora).toBeGreaterThanOrEqual(antes);
    expect(ahora).toBeLessThanOrEqual(Date.now());
  });
});
