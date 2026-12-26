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
    }
  }
}

// cy.request guarda en el navegador la cookie de sesión que devuelve la app, y
// falla si las credenciales no son correctas. El formulario ya tiene sus pruebas.
Cypress.Commands.add('iniciarSesion', ({ email, contrasena }) => {
  cy.request('POST', '/login', { email, contrasena });
});

// Convierte el fichero en un módulo, que es lo que pide `declare global`.
export {};
