import { ErrorTraslado } from '../dominio/errores/error-traslado';
import { MENSAJES_ERROR_TRASLADO } from './textos-traslados';

/** Todos los errores del traslado, para no olvidar ninguno al añadirlo. */
const ERRORES = [
  ErrorTraslado.noInscrito(),
  ErrorTraslado.biciNoEncontrada(),
  ErrorTraslado.biciNoDisponible(),
  ErrorTraslado.biciNoEnTransito(),
  ErrorTraslado.estacionNoEncontrada(),
  ErrorTraslado.estacionLlena(),
  ErrorTraslado.mismaEstacion(),
];

// Requisito de idioma (DoD 7): cada código tiene su mensaje en los dos idiomas.
describe('MENSAJES_ERROR_TRASLADO', () => {
  it.each(ERRORES.map((error) => [error.codigo]))(
    '%s tiene mensaje en español y en inglés, y son distintos',
    (codigo) => {
      const es = MENSAJES_ERROR_TRASLADO.es[codigo];
      const en = MENSAJES_ERROR_TRASLADO.en[codigo];

      expect(es.trim()).not.toBe('');
      expect(en.trim()).not.toBe('');
      expect(es).not.toBe(en);
    },
  );

  it('los dos idiomas tienen exactamente los mismos códigos', () => {
    expect(Object.keys(MENSAJES_ERROR_TRASLADO.en).sort()).toEqual(
      Object.keys(MENSAJES_ERROR_TRASLADO.es).sort(),
    );
    expect(Object.keys(MENSAJES_ERROR_TRASLADO.es)).toHaveLength(
      ERRORES.length,
    );
  });

  it('los mensajes son frases completas, para leerlos en la vista', () => {
    Object.values(MENSAJES_ERROR_TRASLADO).forEach((mensajes) =>
      Object.values(mensajes).forEach((mensaje) =>
        expect(mensaje).toMatch(/^\p{Lu}.*\.$/u),
      ),
    );
  });
});
