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
    cy.viewport(360, 812);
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
    cy.get('[data-cy="alternar-vista-estaciones"]')
      .should('contain.text', 'Ver como lista')
      .and('not.have.attr', 'aria-label');
    cy.get('[data-cy="alternar-vista-estaciones"]').should(
      'not.have.attr',
      'aria-pressed',
    );
    cy.get('[data-cy="alternar-vista-estaciones"]')
      .click()
      .should(($boton) => {
        expect($boton.text().trim()).to.equal('Ver como cuadrícula');
      });
    cy.get('[data-cy="mis-estaciones"]').should('have.class', 'vista-lista');
    cy.get('[data-cy="otras-estaciones"]').should('have.class', 'vista-lista');
    cy.get('[data-cy="aviso-vista-estaciones"]').should(
      'contain.text',
      'Vista de lista',
    );

    cy.contains('[data-cy="otras-estaciones"] [data-cy="estacion"]', ESTACION)
      .find('[data-cy="inscribir"]')
      .click();
    cy.contains('[data-cy="mis-estaciones"] [data-cy="estacion"]', ESTACION)
      .find('[data-cy="desinscribir"]')
      .should('be.visible')
      .and('have.focus');
    cy.get('[data-cy="mis-estaciones"]').should('have.class', 'vista-lista');
    cy.get('[data-cy="otras-estaciones"]').should('have.class', 'vista-lista');

    cy.contains('[data-cy="mis-estaciones"] [data-cy="estacion"]', ESTACION)
      .find('[data-cy="ver-detalle-estacion"]')
      .click();
    cy.get('[data-cy="titulo-detalle-estacion"]').should(
      'contain.text',
      ESTACION,
    );
    cy.get('[data-cy="estado-estacion"]').should('be.visible');
    cy.get('[data-cy="anclajes-estacion"]').should('be.visible');
    cy.get('[data-cy="tooltip-bicicleta"]')
      .first()
      .should(($tooltip) => {
        expect($tooltip.attr('data-tip')).to.match(/^[0-9a-f-]{36}$/i);
        expect($tooltip.attr('aria-label')).to.include(
          $tooltip.attr('data-tip'),
        );
        expect($tooltip.attr('tabindex')).to.equal('0');
      })
      .focus()
      .should(($tooltip) => {
        const ventana = $tooltip[0].ownerDocument.defaultView;
        if (ventana === null) throw new Error('No hay ventana del navegador');
        expect(
          ventana.getComputedStyle($tooltip[0], '::before').opacity,
        ).to.equal('1');
      });
    [641, 768].forEach((ancho) => {
      cy.viewport(ancho, 812);
      cy.get('[data-cy="tooltip-bicicleta"]')
        .first()
        .focus()
        .should(($tooltip) => {
          const ventana = $tooltip[0].ownerDocument.defaultView;
          if (ventana === null) throw new Error('No hay ventana del navegador');
          const estilo = ventana.getComputedStyle($tooltip[0], '::before');
          const transformacion = new ventana.DOMMatrixReadOnly(
            estilo.transform,
          );

          expect(estilo.left).to.equal('0px');
          expect(transformacion.m41).to.equal(0);
        });
      cy.window().then((ventana) => {
        expect(ventana.document.documentElement.scrollWidth).to.be.at.most(
          ventana.innerWidth,
        );
      });
    });
    cy.viewport(360, 812);
    cy.get('[data-cy="texto-estado-bicicleta"]').should('be.visible');
    cy.get('[data-cy="status-estado-bicicleta"]').should('be.visible');
    cy.window().then((ventana) => {
      expect(ventana.document.documentElement.scrollWidth).to.be.at.most(
        ventana.innerWidth,
      );
    });

    cy.get('[data-cy="ir-a-bicis-en-transito"]').click();
    cy.get('[data-cy="sin-bicis-en-transito"]').should('be.visible');
    cy.get('[data-cy="ir-a-traslados"]').click();
    cy.get('[data-cy="sin-traslados"]').should('be.visible');
    cy.get('[data-cy="ir-a-estaciones"]').click();
    cy.get('[data-cy="alternar-vista-estaciones"]').should(($boton) => {
      expect($boton.text().trim()).to.equal('Ver como lista');
    });

    // La navegación devuelve el listado completo y la inscripción persiste.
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

  it('alterna la vista en escritorio y anuncia el modo en inglés', () => {
    cy.viewport(1280, 900);
    cy.visit('/login?lang=en');
    cy.get('[data-cy="email"]').type(CUENTA.email);
    cy.get('[data-cy="contrasena"]').type(CUENTA.contrasena);
    cy.get('[data-cy="enviar-login"]').click();
    cy.get('[data-cy="ir-a-estaciones"]').click();

    cy.get('[data-cy="alternar-vista-estaciones"]')
      .should('contain.text', 'Show list view')
      .and('not.have.attr', 'aria-label');
    cy.get('[data-cy="alternar-vista-estaciones"]').should(
      'not.have.attr',
      'aria-pressed',
    );
    cy.get('[data-cy="alternar-vista-estaciones"]')
      .click()
      .should(($boton) => {
        expect($boton.text().trim()).to.equal('Show grid view');
      });
    cy.get('[data-cy="aviso-vista-estaciones"]').should(
      'contain.text',
      'List view',
    );
    cy.get('[data-cy="mis-estaciones"]').should('have.class', 'vista-lista');
    cy.get('[data-cy="otras-estaciones"]').should('have.class', 'vista-lista');
    cy.get('[data-cy="otras-estaciones"]').should(($lista) => {
      const ventana = $lista[0].ownerDocument.defaultView;
      if (ventana === null) throw new Error('No hay ventana del navegador');
      expect(
        ventana
          .getComputedStyle($lista[0])
          .gridTemplateColumns.trim()
          .split(/\s+/),
      ).to.have.length(1);
    });
  });
});
