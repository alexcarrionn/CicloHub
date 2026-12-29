const JSON_SERVER = 'http://127.0.0.1:3006';

interface CredencialesAcceso {
  email: string;
  contrasena: string;
}

declare global {
  // Cypress solo permite añadir comandos a sus tipos ampliando su namespace.
  // eslint-disable-next-line @typescript-eslint/no-namespace -- es como Cypress tipa los comandos propios
  namespace Cypress {
    interface Chainable {
      /** Inicia sesión sin pasar por el formulario. La cuenta debe existir. */
      iniciarSesion(credenciales: CredencialesAcceso): Chainable<void>;
      /** Borra de json-server la cuenta de una prueba y sus inscripciones. */
      borrarCuenta(email: string): Chainable<void>;
    }
  }
}

// cy.request guarda en el navegador la cookie de sesión que devuelve la app, y
// falla si las credenciales no son correctas. El formulario ya tiene sus pruebas.
Cypress.Commands.add('iniciarSesion', ({ email, contrasena }) => {
  cy.request('POST', '/login', { email, contrasena });
});

// Lo que guarda json-server con el id del transportista (E3-89, E3-91, E3-92).
const COLECCIONES_DEL_TRANSPORTISTA = [
  'inscripciones',
  'bicisEnTransito',
  'traslados',
];

// Deja los datos como si la cuenta no existiera, sin tocar los de otras.
Cypress.Commands.add('borrarCuenta', (email) => {
  const borrar = (coleccion: string, filtro: Record<string, string>) =>
    cy
      .request<{ id: string }[]>({
        url: `${JSON_SERVER}/${coleccion}`,
        qs: filtro,
      })
      .then(({ body }) => {
        body.forEach(({ id }) => {
          if (coleccion === 'transportistas') {
            COLECCIONES_DEL_TRANSPORTISTA.forEach((suya) => {
              borrar(suya, { transportistaId: id });
            });
          }
          cy.request('DELETE', `${JSON_SERVER}/${coleccion}/${id}`);
        });
      });
  borrar('transportistas', { email });
});

// Convierte el fichero en un módulo, que es lo que pide `declare global`.
export {};
