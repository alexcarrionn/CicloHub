require('@testing-library/jest-dom');

const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { HttpService } = require('@nestjs/axios');
const { Test } = require('@nestjs/testing');
const { JSDOM } = require('jsdom');
const request = require('supertest');
const { AppModule } = require('../src/app.module');
const { configurarAplicacion } = require('../src/configurar-aplicacion');
const { crearJsonServerSimulado } = require('./json-server-simulado');

const SCRIPT_FORMULARIOS = readFileSync(
  join(__dirname, '..', 'public', 'js', 'formularios.js'),
  'utf8',
);

describe('Vista de registro', () => {
  let aplicacion;
  let documento;
  let ventana;

  const campo = (id) => documento.getElementById(id);
  const error = (id) => documento.getElementById(`error-${id}`);

  /** Envía el formulario y espera a que la vista muestre la respuesta. */
  async function enviarFormulario() {
    const formulario = campo('form-registro');
    const boton = formulario.querySelector('button');
    formulario.dispatchEvent(
      new ventana.Event('submit', { bubbles: true, cancelable: true }),
    );
    while (boton.disabled) {
      await new Promise((resolver) => {
        setTimeout(resolver, 5);
      });
    }
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HttpService)
      .useValue(crearJsonServerSimulado())
      .compile();
    aplicacion = modulo.createNestApplication();
    configurarAplicacion(aplicacion);
    await aplicacion.init();
  });

  beforeEach(async () => {
    const servidor = aplicacion.getHttpServer();
    const { text } = await request(servidor)
      .get('/registro?lang=es')
      .expect(200);
    const dom = new JSDOM(text, {
      runScripts: 'dangerously',
      url: 'http://localhost/registro?lang=es',
    });
    ventana = dom.window;
    documento = ventana.document;
    ventana.eval(SCRIPT_FORMULARIOS);
    // Doble de axios: manda la petición a la app con Supertest y falla igual
    // que axios cuando el estado no es 2xx.
    ventana.axios = {
      post: async (url, datos) => {
        const { pathname, search } = new URL(url);
        const { status, body } = await request(servidor)
          .post(pathname + search)
          .send(datos);
        if (status >= 400) {
          throw Object.assign(new Error('Petición rechazada'), {
            response: { status, data: body },
          });
        }
      },
    };
  });

  afterEach(() => {
    ventana.close();
  });

  afterAll(async () => {
    await aplicacion.close();
  });

  it('marca cada campo que falta si se envía vacío', async () => {
    await enviarFormulario();

    const mensajes = {
      nombreCompleto: 'Escribe tu nombre completo.',
      email: 'Escribe tu email.',
      contrasena: 'Escribe una contraseña.',
    };
    Object.entries(mensajes).forEach(([id, mensaje]) => {
      expect(campo(id)).toHaveAttribute('aria-invalid', 'true');
      expect(campo(id)).toHaveAccessibleDescription(
        expect.stringContaining(mensaje),
      );
      expect(error(id)).toHaveTextContent(mensaje);
      expect(error(id)).toBeVisible();
    });
  });

  it('quita el error de un campo al rellenarlo y deja los demás', async () => {
    await enviarFormulario();

    campo('email').value = 'l';
    campo('email').dispatchEvent(new ventana.Event('input', { bubbles: true }));

    expect(campo('email')).not.toHaveAttribute('aria-invalid');
    expect(error('email')).not.toBeVisible();
    expect(campo('nombreCompleto')).toHaveAttribute('aria-invalid', 'true');
  });

  it('conserva el nombre y el email tras un error, pero no la contraseña', async () => {
    campo('nombreCompleto').value = 'Lucía Martín Gómez';
    campo('email').value = 'lucia@ejemplo.es';
    campo('contrasena').value = 'corta';

    await enviarFormulario();

    expect(error('contrasena')).toBeVisible();
    expect(campo('nombreCompleto')).toHaveValue('Lucía Martín Gómez');
    expect(campo('email')).toHaveValue('lucia@ejemplo.es');
    expect(campo('contrasena')).toHaveValue('');
  });
});
