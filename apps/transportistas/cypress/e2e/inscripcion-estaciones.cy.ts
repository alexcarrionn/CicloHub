// Caso de uso completo de E3-89, del navegador a los datos: la app, json-server
// y la API de CicloHub con sus datos de ejemplo. Ver el README.
const CUENTA = {
  nombreCompleto: 'Transportista de Cypress',
  email: 'cypress@ejemplo.es',
  contrasena: 'contrasena-de-ejemplo',
};
const ESTACION = 'Plaza del Ejemplo, 1';

describe('Inscribirse en estaciones', () => {
  beforeEach(() => {
    cy.borrarCuenta(CUENTA.email);
    cy.request('POST', '/registro', CUENTA);
    cy.viewport(375, 812);
  });

  it('entra, busca una estación, se inscribe y se desinscribe', () => {
    cy.visit('/login?lang=es');
    cy.get('[data-cy="email"]').type(CUENTA.email);
    cy.get('[data-cy="contrasena"]').type(CUENTA.contrasena);
    cy.get('[data-cy="enviar-login"]').click();
    cy.get('[data-cy="nombre-usuario"]').should(
      'have.text',
      CUENTA.nombreCompleto,
    );

    cy.get('[data-cy="ir-a-estaciones"]').click();
    cy.get('[data-cy="sin-mis-estaciones"]').should('be.visible');
    cy.get('[data-cy="otras-estaciones"] [data-cy="estacion"]').should(
      'have.length.greaterThan',
      1,
    );

    // Sin mayúsculas y con las palabras en otro orden.
    cy.get('[data-cy="buscar"]').type('ejemplo plaza');
    cy.get('[data-cy="enviar-busqueda"]').click();
    cy.location('search').should('include', 'buscar=');
    cy.get('[data-cy="estacion"]').should('have.length', 1);

    cy.contains('[data-cy="otras-estaciones"] [data-cy="estacion"]', ESTACION)
      .find('[data-cy="inscribir"]')
      .click();
    cy.contains('[data-cy="mis-estaciones"] [data-cy="estacion"]', ESTACION)
      .find('[data-cy="desinscribir"]')
      .should('be.visible')
      .and('have.focus');

    cy.contains('[data-cy="mis-estaciones"] [data-cy="estacion"]', ESTACION)
      .find('[data-cy="ver-detalle-estacion"]')
      .click();
    cy.get('[data-cy="titulo-detalle-estacion"]').should(
      'contain.text',
      ESTACION,
    );
    cy.get('[data-cy="estado-estacion"]').should('be.visible');
    cy.get('[data-cy="anclajes-estacion"]').should('be.visible');

    cy.get('[data-cy="ir-a-bicis-en-transito"]').click();
    cy.get('[data-cy="sin-bicis-en-transito"]').should('be.visible');
    cy.get('[data-cy="ir-a-traslados"]').click();
    cy.get('[data-cy="sin-traslados"]').should('be.visible');
    cy.get('[data-cy="ir-a-estaciones"]').click();

    // Está guardado: sigue ahí al volver a pedir el listado completo.
    cy.get('[data-cy="ver-todas"]').click();
    cy.get('[data-cy="mis-estaciones"] [data-cy="estacion"]')
      .should('have.length', 1)
      .and('contain.text', ESTACION);

    cy.get('[data-cy="mis-estaciones"] [data-cy="desinscribir"]').click();
    cy.get('[data-cy="sin-mis-estaciones"]').should('be.visible');
    cy.reload();
    cy.get('[data-cy="sin-mis-estaciones"]').should('be.visible');
    cy.get('[data-cy="otras-estaciones"]').should('contain.text', ESTACION);

    cy.visit('/bicis-en-transito?lang=en');
    cy.get('[data-cy="titulo-bicis-en-transito"]').should(
      'contain.text',
      'My bikes in transit',
    );
    cy.get('[data-cy="sin-bicis-en-transito"]').should('be.visible');
  });
});
