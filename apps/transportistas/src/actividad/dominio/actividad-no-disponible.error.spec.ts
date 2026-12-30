import { ActividadNoDisponibleError } from './actividad-no-disponible.error';

describe('ActividadNoDisponibleError', () => {
  it('lleva su nombre, un mensaje y la causa original para el log', () => {
    const causa = new Error('ECONNREFUSED');

    const error = new ActividadNoDisponibleError(causa);

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('ActividadNoDisponibleError');
    expect(error.message).toBe(
      'No se ha podido leer la actividad del transportista',
    );
    expect(error.cause).toBe(causa);
  });
});
