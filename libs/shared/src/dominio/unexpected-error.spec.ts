import { left } from './either';
import { UnexpectedError } from './unexpected-error';

describe('UnexpectedError', () => {
  it('guarda la causa original para poder registrarla', () => {
    const causa = new Error('connect ECONNREFUSED 127.0.0.1:5432');

    const error = UnexpectedError.create(causa);

    expect(error.error).toBe(causa);
  });

  it('da un mensaje genérico que no revela la causa', () => {
    const error = UnexpectedError.create(new Error('password incorrecta'));

    expect(error.errorMessage).toBe('Se ha producido un error inesperado');
    expect(error.errorMessage).not.toContain('password');
  });

  it('se puede devolver en el lado izquierdo de un Either', () => {
    const resultado = left(UnexpectedError.create(new Error('caída')));

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(UnexpectedError);
  });
});
