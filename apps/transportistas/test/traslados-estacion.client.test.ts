import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

const ESTACION_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const BICICLETA_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';

describe('Acciones de traslado del detalle de estación', () => {
  let guion: string;
  let dom: JSDOM;
  const post = jest.fn();

  beforeAll(async () => {
    guion = await readFile(
      join(__dirname, '..', 'public', 'js', 'traslados-estacion.js'),
      'utf8',
    );
  });

  beforeEach(() => {
    dom = new JSDOM(
      `<div id="detalle-estacion-acciones" data-estacion-id="${ESTACION_ID}" data-error-conexion="No se pudo conectar.">
        <p id="error-traslado" role="alert" hidden></p>
        <button type="button" data-accion-traslado="entrega" data-bicicleta-id="${BICICLETA_ID}"></button>
      </div>`,
      { runScripts: 'outside-only', url: 'http://localhost/estaciones' },
    );
    dom.window.axios = { post };
    dom.window.eval(guion);
  });

  afterEach(() => {
    dom.window.close();
    jest.resetAllMocks();
  });

  it('envía la entrega y muestra el mensaje de error devuelto por la API', async () => {
    post.mockRejectedValue({
      response: { status: 409, data: { mensaje: 'La estación está llena.' } },
    });

    dom.window.document.querySelector('button')?.click();
    await new Promise<void>((resolver) => {
      setImmediate(resolver);
    });

    expect(post).toHaveBeenCalledWith(
      `/estaciones/${ESTACION_ID}/bicis/${BICICLETA_ID}/entrega`,
    );
    const error = dom.window.document.getElementById('error-traslado');
    expect(error?.textContent).toBe('La estación está llena.');
    expect(error?.hidden).toBe(false);
    expect(dom.window.document.querySelector('button')?.disabled).toBe(false);
  });

  it('muestra el fallback de conexión si la petición falla sin respuesta HTTP', async () => {
    post.mockRejectedValue(new Error('conexión interrumpida'));

    dom.window.document.querySelector('button')?.click();
    await new Promise<void>((resolver) => {
      setImmediate(resolver);
    });

    expect(
      dom.window.document.getElementById('error-traslado')?.textContent,
    ).toBe('No se pudo conectar.');
  });
});
