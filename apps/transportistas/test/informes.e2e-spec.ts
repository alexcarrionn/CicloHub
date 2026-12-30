import { HttpService } from '@nestjs/axios';
import { HttpStatus } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { COOKIE_SESION } from '../src/autenticacion/api/sesion';
import { configurarAplicacion } from '../src/configurar-aplicacion';
import { Reloj } from '../src/informes/aplicacion/reloj';
import type { ActividadTransportista } from '../src/actividad/dominio/actividad-transportista';
import { ActividadNoDisponibleError } from '../src/actividad/dominio/actividad-no-disponible.error';
import { RepositorioActividad } from '../src/actividad/dominio/repositorio-actividad';
import {
  ACTIVIDAD_CON_DATOS,
  ACTIVIDAD_VACIA,
  FECHA_INFORME,
  TRANSPORTISTA,
  traslado,
} from './datos/actividad';
import { crearJsonServerSimulado } from './json-server-simulado';
import { textoDelPdf } from './utilidades/texto-pdf';

/** Repositorio en memoria: la actividad de cada transportista en un `Map`. */
class RepositorioActividadEnMemoria extends RepositorioActividad {
  readonly actividades = new Map<string, ActividadTransportista>();

  caido = false;

  falloInesperado = false;

  obtenerDe(transportistaId: string): Promise<ActividadTransportista> {
    if (this.caido) {
      return Promise.reject(new ActividadNoDisponibleError());
    }
    if (this.falloInesperado) {
      return Promise.reject(new Error('fallo inesperado'));
    }
    return Promise.resolve(
      this.actividades.get(transportistaId) ?? ACTIVIDAD_VACIA,
    );
  }
}

function recogerBinario(
  respuesta: request.Response,
  terminar: (error: Error | null, cuerpo: Buffer) => void,
): void {
  const trozos: Buffer[] = [];
  respuesta.on('data', (trozo: Buffer) => trozos.push(trozo));
  respuesta.on('end', () => terminar(null, Buffer.concat(trozos)));
}

describe('Informe en PDF del transportista (E3-92)', () => {
  let aplicacion: NestExpressApplication;
  const repositorio = new RepositorioActividadEnMemoria();
  const jsonServer = crearJsonServerSimulado();
  /** Cookie de la sesión de la transportista, con el login real de E3-88. */
  let cookie: string;
  /** Id que le ha dado el registro: es el que guarda la sesión. */
  let transportistaId: string;

  /** El servidor HTTP de la app, con el tipo que espera Supertest. */
  function servidor(): App {
    return aplicacion.getHttpServer();
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HttpService)
      .useValue(jsonServer)
      .overrideProvider(RepositorioActividad)
      .useValue(repositorio)
      .overrideProvider(Reloj)
      .useValue({ ahora: () => FECHA_INFORME })
      .compile();
    aplicacion = modulo.createNestApplication<NestExpressApplication>();
    configurarAplicacion(aplicacion);
    await aplicacion.init();

    const cuenta = {
      nombreCompleto: TRANSPORTISTA.nombre,
      email: 'lucia@ejemplo.es',
      contrasena: 'contrasena-de-ejemplo',
    };
    await request(servidor())
      .post('/registro?lang=es')
      .send(cuenta)
      .expect(HttpStatus.CREATED);
    const login = await request(servidor())
      .post('/login?lang=es')
      .send({ email: cuenta.email, contrasena: cuenta.contrasena })
      .expect(HttpStatus.OK);
    const cookieLogin = login
      .get('Set-Cookie')
      ?.find((valor) => valor.startsWith(`${COOKIE_SESION}=`));
    if (!cookieLogin) throw new Error('El login no ha devuelto la cookie');
    cookie = cookieLogin;
    [{ id: transportistaId }] = jsonServer.transportistas;
  });

  beforeEach(() => {
    repositorio.actividades.clear();
    repositorio.caido = false;
    repositorio.falloInesperado = false;
  });

  afterAll(async () => {
    await aplicacion.close();
  });

  function pedirInforme(ruta = '/informe') {
    return request(servidor())
      .get(ruta)
      .set('Cookie', cookie)
      .buffer(true)
      .parse(recogerBinario);
  }

  describe('Escenario: Generar el informe', () => {
    it('con sesión, genera en el servidor un PDF con mis datos, estaciones, bicis en tránsito y traslados', async () => {
      repositorio.actividades.set(transportistaId, ACTIVIDAD_CON_DATOS);

      const respuesta = await pedirInforme().expect(200);

      expect(respuesta.headers['content-type']).toBe('application/pdf');
      expect(respuesta.headers['content-disposition']).toBe(
        'inline; filename="informe-transportista.pdf"',
      );
      expect(respuesta.headers['cache-control']).toBe('no-store');
      const pdf = respuesta.body as Buffer;
      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
      expect(await textoDelPdf(pdf)).toEqual(
        expect.arrayContaining([
          'Transportista: Lucía Pérez',
          'estacion-norte',
          'estacion-sur',
          'bici-9',
          'Traslados hechos',
          '2026-12',
        ]),
      );
    });

    it('con gráficas de esa información (dos imágenes dentro del PDF)', async () => {
      repositorio.actividades.set(transportistaId, ACTIVIDAD_CON_DATOS);

      const respuesta = await pedirInforme().expect(200);

      const imagenes = (respuesta.body as Buffer)
        .toString('latin1')
        .match(/\/XObject\s*<<\s*\/I\d+ \d+ 0 R/g);
      expect(imagenes).toHaveLength(2);
    });

    it('/informe/descarga lo descarga como fichero', async () => {
      const respuesta = await pedirInforme('/informe/descarga').expect(200);

      expect(respuesta.headers['content-type']).toBe('application/pdf');
      expect(respuesta.headers['content-disposition']).toBe(
        'attachment; filename="informe-transportista.pdf"',
      );
    });

    it('con ?lang=en sale en inglés', async () => {
      const respuesta = await pedirInforme('/informe?lang=en').expect(200);

      expect(respuesta.headers['content-disposition']).toContain(
        'transporter-report.pdf',
      );
      expect(await textoDelPdf(respuesta.body as Buffer)).toContain(
        'Transporter report',
      );
    });

    it('añadir un traslado aumenta en uno el total del informe', async () => {
      repositorio.actividades.set(transportistaId, ACTIVIDAD_CON_DATOS);
      const antes = await textoDelPdf(
        (await pedirInforme().expect(200)).body as Buffer,
      );
      repositorio.actividades.set(transportistaId, {
        ...ACTIVIDAD_CON_DATOS,
        traslados: [
          ...ACTIVIDAD_CON_DATOS.traslados,
          traslado('2026-12-20T10:00:00Z'),
        ],
      });
      const despues = await textoDelPdf(
        (await pedirInforme().expect(200)).body as Buffer,
      );

      const total = (texto: string[]) =>
        Number(texto[texto.indexOf('Traslados hechos') + 1]);
      expect(total(despues)).toBe(total(antes) + 1);
    });
  });

  describe('Escenario: Sin actividad', () => {
    it('se genera igual, con los apartados vacíos o a cero', async () => {
      const respuesta = await pedirInforme().expect(200);

      expect(respuesta.headers['content-type']).toBe('application/pdf');
      const texto = await textoDelPdf(respuesta.body as Buffer);
      expect(texto.filter((linea) => linea === 'Ninguna')).toHaveLength(2);
      expect(texto).toContain('Todavía no has hecho ningún traslado.');
      expect(texto[texto.indexOf('Traslados hechos') + 1]).toBe('0');
    });
  });

  describe('Escenario: Acceso protegido', () => {
    it.each(['/informe', '/informe/descarga'])(
      'sin sesión, %s redirige al login',
      async (ruta) => {
        const respuesta = await request(servidor())
          .get(ruta)
          .expect(HttpStatus.SEE_OTHER);

        expect(respuesta.headers.location).toBe('/login');
        expect(respuesta.headers['content-type']).not.toBe('application/pdf');
      },
    );
  });

  describe('Si json-server no responde', () => {
    it('devuelve 503 y no un PDF a medias', async () => {
      repositorio.caido = true;

      const respuesta = await request(servidor())
        .get('/informe')
        .set('Cookie', cookie)
        .expect(503);

      expect(respuesta.headers['content-type']).toContain('application/json');
    });
  });

  describe('Si falla otra cosa', () => {
    it('devuelve 500 sin detalles internos', async () => {
      repositorio.falloInesperado = true;

      const respuesta = await request(servidor())
        .get('/informe')
        .set('Cookie', cookie)
        .expect(500);

      expect(JSON.stringify(respuesta.body)).not.toContain('fallo inesperado');
    });
  });
});
