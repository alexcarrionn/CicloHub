import { GestorNoEncontradoError } from './gestor-no-encontrado.error';
import { LimitesUsoNoValidosError } from './limites-uso-no-validos.error';

describe('Errores de límites de uso de gestores', () => {
  it('LimitesUsoNoValidosError con campo limiteDiarioMinutos expone el campo y su mensaje', () => {
    const error = LimitesUsoNoValidosError.create('limiteDiarioMinutos');

    expect(error.campo).toBe('limiteDiarioMinutos');
    expect(error.errorMessage).toBe(
      'El campo limiteDiarioMinutos no es válido',
    );
  });

  it('LimitesUsoNoValidosError con campo limiteSemanalMinutos expone el campo y su mensaje', () => {
    const error = LimitesUsoNoValidosError.create('limiteSemanalMinutos');

    expect(error.campo).toBe('limiteSemanalMinutos');
    expect(error.errorMessage).toBe(
      'El campo limiteSemanalMinutos no es válido',
    );
  });

  it('LimitesUsoNoValidosError sin campo indica mensaje genérico y campo undefined', () => {
    const error = LimitesUsoNoValidosError.create();

    expect(error.campo).toBeUndefined();
    expect(error.errorMessage).toBe('Los límites de uso no son válidos');
  });

  it('GestorNoEncontradoError expone su mensaje', () => {
    const error = GestorNoEncontradoError.create();

    expect(error.errorMessage).toBe('No existe el gestor');
  });
});
