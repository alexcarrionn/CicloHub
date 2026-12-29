// Caso de uso «generar el informe» de E3-92, del navegador a los datos: la app
// en el puerto 3005 y json-server en el 3006 (ver el README). El PDF no se
// puede leer en el navegador de Cypress, así que se pide con cy.request, que
// comparte la cookie de sesión con el navegador.
const JSON_SERVER = 'http://127.0.0.1:3006';
const CUENTA = {
  nombreCompleto: 'Transportista del informe',
  email: 'cypress-informe@ejemplo.es',
  contrasena: 'contrasena-de-ejemplo',
};

interface ConId {
  id: string;
}

/** Borra de json-server la cuenta de la prueba y todo lo que lleve su id. */
function borrarDatosDePrueba(): void {
  cy.request<ConId[]>({
    url: `${JSON_SERVER}/transportistas`,
    qs: { email: CUENTA.email },
  }).then(({ body: cuentas }) => {
    cuentas.forEach(({ id: transportistaId }) => {
      ['inscripciones', 'bicisEnTransito', 'traslados'].forEach((coleccion) => {
        cy.request<ConId[]>({
          url: `${JSON_SERVER}/${coleccion}`,
          qs: { transportistaId },
        }).then(({ body }) => {
          body.forEach(({ id }) => {
            cy.request('DELETE', `${JSON_SERVER}/${coleccion}/${id}`);
          });
        });
      });
      cy.request('DELETE', `${JSON_SERVER}/transportistas/${transportistaId}`);
    });
  });
}

/** Lo que el transportista ha hecho con la app, guardado en json-server. */
function crearActividad(transportistaId: string): void {
  cy.request('POST', `${JSON_SERVER}/inscripciones`, {
    transportistaId,
    estacionId: 'estacion-cypress',
  });
  cy.request('POST', `${JSON_SERVER}/traslados`, {
    transportistaId,
    bicicletaId: 'bici-cypress',
    estacionOrigenId: 'estacion-cypress',
    estacionDestinoId: 'estacion-destino-cypress',
    fecha: '2026-12-01T10:00:00.000Z',
  });
}

describe('Generar el informe en PDF', () => {
  beforeEach(() => {
    borrarDatosDePrueba();
    cy.request('POST', '/registro', CUENTA);
    cy.request<ConId[]>({
      url: `${JSON_SERVER}/transportistas`,
      qs: { email: CUENTA.email },
    }).then(({ body: [cuenta] }) => crearActividad(cuenta.id));
  });

  after(() => {
    borrarDatosDePrueba();
  });

  it('con sesión, abre el informe en el navegador y lo descarga en su idioma', () => {
    cy.iniciarSesion(CUENTA);

    cy.request({ url: '/informe?lang=es', encoding: 'binary' }).then(
      ({ status, headers, body }) => {
        expect(status).to.equal(200);
        expect(headers['content-type']).to.include('application/pdf');
        expect(headers['content-disposition']).to.equal(
          'inline; filename="informe-transportista.pdf"',
        );
        expect(headers['cache-control']).to.equal('no-store');
        expect(String(body).startsWith('%PDF-')).to.equal(true);
      },
    );

    cy.request({ url: '/informe/descarga?lang=en', encoding: 'binary' }).then(
      ({ status, headers, body }) => {
        expect(status).to.equal(200);
        expect(headers['content-disposition']).to.equal(
          'attachment; filename="transporter-report.pdf"',
        );
        expect(String(body)).to.include('(Transporter report)');
      },
    );
  });

  it('sin sesión lleva al login en vez de dar el informe', () => {
    cy.clearCookies();
    cy.visit('/informe?lang=es');

    cy.location('pathname').should('eq', '/login');
    cy.get('[data-cy="titulo-login"]').should('be.visible');
  });
});
