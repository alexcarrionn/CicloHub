import { EmailNoValidoError } from './errores/email-no-valido.error';
import { Email, LONGITUD_MAXIMA_EMAIL } from './email';

const DOMINIO = '@um.es';

/** Email con formato correcto y la longitud indicada. */
function emailDeLongitud(longitud: number): string {
  return 'a'.repeat(longitud - DOMINIO.length) + DOMINIO;
}

describe('Email', () => {
  it.each([
    ['normal', 'ana@um.es', 'ana@um.es'],
    ['con subdominio', 'ana@alu.um.es', 'ana@alu.um.es'],
    ['con mayúsculas', 'Ana@UM.es', 'ana@um.es'],
    ['con espacios alrededor', '  ana@um.es ', 'ana@um.es'],
  ])('acepta un email %s y lo normaliza', (_caso, texto, esperado) => {
    const resultado = Email.create(texto);

    expect(resultado.isRight()).toBe(true);
    expect((resultado.value as Email).valor).toBe(esperado);
  });

  it.each([
    ['vacío', ''],
    ['con solo espacios', '   '],
    ['sin @', 'ana.um.es'],
    ['con dos @', 'ana@um@um.es'],
    ['sin nombre antes de la @', '@um.es'],
    ['sin dominio', 'ana@'],
    ['sin punto en el dominio', 'ana@um'],
    ['con un espacio en medio', 'ana lopez@um.es'],
  ])('rechaza un email %s', (_caso, texto) => {
    const resultado = Email.create(texto);

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(EmailNoValidoError);
  });

  it.each([
    ['uno menos del límite', LONGITUD_MAXIMA_EMAIL - 1],
    ['justo el límite', LONGITUD_MAXIMA_EMAIL],
  ])('acepta un email con %s de longitud', (_caso, longitud) => {
    const resultado = Email.create(emailDeLongitud(longitud));

    expect(resultado.isRight()).toBe(true);
  });

  it('rechaza un email con uno más del límite de longitud', () => {
    const resultado = Email.create(emailDeLongitud(LONGITUD_MAXIMA_EMAIL + 1));

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(EmailNoValidoError);
  });

  it('dos emails que solo cambian en las mayúsculas son iguales', () => {
    const a = Email.create('Ana@um.es').value as Email;
    const b = Email.create('ana@um.es').value as Email;

    expect(a.equals(b)).toBe(true);
  });

  it('dos emails con distinto texto no son iguales', () => {
    const a = Email.create('ana@um.es').value as Email;
    const b = Email.create('luis@um.es').value as Email;

    expect(a.equals(b)).toBe(false);
  });
});
