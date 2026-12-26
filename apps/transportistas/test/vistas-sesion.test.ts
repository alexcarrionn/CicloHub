import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { HttpService } from '@nestjs/axios';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { type DOMWindow, JSDOM } from 'jsdom';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurarAplicacion } from '../src/configurar-aplicacion';
import { crearJsonServerSimulado } from './json-server-simulado';

describe('Vista de registro', () => {
  let aplicacion: NestExpressApplication;
  let documento: Document;
  let ventana: DOMWindow;
  let scriptFormularios: string;

  function elemento<T extends HTMLElement>(id: string): T {
    const encontrado = documento.getElementById(id);
    if (!encontrado) throw new Error(`No existe el elemento ${id}`);
    return encontrado as T;
  }

  const campo = (id: string) => elemento<HTMLInputElement>(id);
  const error = (id: string) => elemento(`error-${id}`);

  /** Pulsa el botón, como el usuario, y espera a que la vista responda. */
  async function enviarFormulario(): Promise<void> {
    const boton = documento.querySelector<HTMLButtonElement>(
      '[data-cy="enviar-registro"]',
    );
    if (!boton) throw new Error('El registro no tiene botón de envío');
    // El botón se vuelve a activar cuando llega la respuesta.
    const respondido = new Promise<void>((resolver) => {
      const observador = new ventana.MutationObserver(() => {
        if (boton.disabled) return;
        observador.disconnect();
        resolver();
      });
      observador.observe(boton, { attributes: true });
    });
    boton.click();
    await respondido;
  }

  beforeAll(async () => {
    scriptFormularios = await readFile(
      join(__dirname, '..', 'public', 'js', 'formularios.js'),
      'utf8',
    );
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HttpService)
      .useValue(crearJsonServerSimulado())
      .compile();
    aplicacion = modulo.createNestApplication<NestExpressApplication>();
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
    ventana.eval(scriptFormularios);
    // Doble de axios: manda la petición a la app con Supertest y falla igual
    // que axios cuando el estado no es 2xx.
    ventana.axios = {
      post: async (url: string, datos: object) => {
        const { pathname, search } = new URL(url);
        const respuesta = await request(servidor)
          .post(pathname + search)
          .send(datos);
        if (!respuesta.ok) {
          throw Object.assign(new Error('Petición rechazada'), {
            response: {
              status: respuesta.status,
              data: respuesta.body as unknown,
            },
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
