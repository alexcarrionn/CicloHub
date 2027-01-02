// Gráficas de actividad. El traslado nuevo se guarda en json-server para
// comprobar que la vista lo incorpora al volver.
const JSON_SERVER = 'http://127.0.0.1:3006';
const ESTACION = 'e5700001-0000-4000-8000-000000000001';
const ESTACION_DESTINO = 'e5700002-0000-4000-8000-000000000002';
const CUENTA = {
  nombreCompleto: 'Transportista de las gráficas',
  email: 'cypress-graficas@ejemplo.es',
  contrasena: 'contrasena-de-ejemplo',
};

interface ConId {
  id: string;
}

interface GraficaCypress {
  readonly data: { datasets: { data: number[] }[] };
  readonly tooltip: { opacity: number };
  readonly canvas: HTMLCanvasElement;
  getDatasetMeta(indice: number): { data: { x: number; y: number }[] };
  getActiveElements(): unknown[];
}

interface VentanaConChart extends Window {
  Chart: {
    getChart(lienzo: HTMLCanvasElement): GraficaCypress | undefined;
  };
}

function graficaDe(ventana: Window, id: string): GraficaCypress {
  const lienzo = ventana.document.getElementById(id) as HTMLCanvasElement;
  const grafica = (ventana as unknown as VentanaConChart).Chart.getChart(
    lienzo,
  );
  if (!grafica) throw new Error(`No hay gráfica ${id}`);
  return grafica;
}

function crearTraslado(
  transportistaId: string,
  fecha: string,
  bicicletaId: string,
): void {
  cy.request('POST', `${JSON_SERVER}/traslados`, {
    transportistaId,
    bicicletaId,
    estacionOrigenId: ESTACION,
    estacionDestinoId: ESTACION_DESTINO,
    recogidaEn: fecha,
    fecha,
  });
}

describe('Gráficas de actividad', () => {
  after(() => {
    cy.borrarCuenta(CUENTA.email);
  });

  it('muestra las gráficas, permite consultar valores y actualiza al volver tras un traslado', () => {
    cy.borrarCuenta(CUENTA.email);
    cy.request('POST', '/registro', CUENTA);
    cy.request<ConId[]>({
      url: `${JSON_SERVER}/transportistas`,
      qs: { email: CUENTA.email },
    }).then(({ body: [cuenta] }) => {
      cy.request('POST', `${JSON_SERVER}/inscripciones`, {
        transportistaId: cuenta.id,
        estacionId: ESTACION,
      });
      crearTraslado(cuenta.id, '2026-12-01T10:00:00.000Z', 'bici-cypress-1');
    });
    cy.iniciarSesion(CUENTA);
    cy.viewport(360, 812);
    cy.visit('/mis-datos?lang=es');

    cy.get('[data-cy="titulo-mis-datos"]').should('have.text', 'Mis datos');
    cy.get('[data-cy="ir-a-mis-datos"]').should(
      'have.attr',
      'href',
      '/mis-datos',
    );
    cy.get('[data-cy="grafica-traslados"]').should('be.visible');
    cy.get('[data-cy="grafica-ocupacion"]').should('be.visible');
    cy.get('[data-cy="resumen-traslados"]')
      .invoke('text')
      .should('match', /: 1/);

    cy.window()
      .then((ventana) => {
        const grafica = graficaDe(ventana, 'grafica-traslados');
        expect(grafica.data.datasets[0].data).to.deep.equal([1]);
        const barra = grafica.getDatasetMeta(0).data[0];
        const rect = grafica.canvas.getBoundingClientRect();
        return {
          x: rect.left + barra.x,
          y: rect.top + barra.y,
        };
      })
      .then(({ x, y }) => {
        cy.get('[data-cy="grafica-traslados"]')
          .trigger('mousemove', { clientX: x, clientY: y, force: true })
          .trigger('click', { clientX: x, clientY: y, force: true });
      });
    cy.window().should((ventana) => {
      const grafica = graficaDe(ventana, 'grafica-traslados');
      expect(grafica.getActiveElements()).to.have.length(1);
      expect(grafica.tooltip.opacity).to.equal(1);
    });
    cy.window().then((ventana) => {
      const grafica = graficaDe(ventana, 'grafica-ocupacion');
      expect(grafica.data.datasets[0].data).to.have.length(2);
    });

    cy.request<ConId[]>({
      url: `${JSON_SERVER}/transportistas`,
      qs: { email: CUENTA.email },
    }).then(({ body: [cuenta] }) => {
      crearTraslado(cuenta.id, '2026-12-02T10:00:00.000Z', 'bici-cypress-2');
    });
    cy.get('[data-cy="ir-a-estaciones"]').click();
    cy.get('[data-cy="ir-a-mis-datos"]').click();

    cy.get('[data-cy="resumen-traslados"]')
      .invoke('text')
      .should('match', /: 2/);
    cy.window().then((ventana) => {
      const grafica = graficaDe(ventana, 'grafica-traslados');
      expect(grafica.data.datasets[0].data).to.deep.equal([2]);
      expect(ventana.document.documentElement.scrollWidth).to.be.at.most(
        ventana.innerWidth,
      );
    });
  });
});
