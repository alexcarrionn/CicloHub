/* global describe, it, cy, expect */
describe('Selector de idioma', () => {
  it('cambia entre español e inglés desde la interfaz', () => {
    cy.viewport(375, 812);
    cy.visit('/', { headers: { 'Accept-Language': 'es' } });

    cy.get('html').should('have.attr', 'lang', 'es');
    cy.get('[data-cy="cabecera"]').should(
      'have.css',
      'flex-direction',
      'column',
    );
    cy.get('[data-cy="titulo-inicio"]').should(
      'contain.text',
      'Aplicación de transportistas',
    );

    cy.request('/css/aplicacion.css').its('status').should('eq', 200);
    cy.request('/css/tailwind.css').then(({ headers, status }) => {
      expect(status).to.equal(200);
      expect(headers['content-type']).to.include('text/css');
    });

    cy.viewport(1024, 768);
    cy.get('[data-cy="cabecera"]').should('have.css', 'flex-direction', 'row');
    cy.get('[data-cy="idioma-en"]').click();

    cy.location('search').should('eq', '?lang=en');
    cy.get('html').should('have.attr', 'lang', 'en');
    cy.title().should('eq', 'Transportistas');
    cy.get('[data-cy="titulo-inicio"]').should(
      'contain.text',
      'Transportistas application',
    );
    cy.get('[data-cy="idioma-es"]').click();

    cy.location('search').should('eq', '?lang=es');
    cy.get('html').should('have.attr', 'lang', 'es');
  });
});
