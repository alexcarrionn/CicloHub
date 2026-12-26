import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { JSDOM } from 'jsdom';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurarAplicacion } from '../src/configurar-aplicacion';

describe('Interfaz MVC de transportistas', () => {
  let aplicacion: NestExpressApplication;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    aplicacion = modulo.createNestApplication<NestExpressApplication>();
    configurarAplicacion(aplicacion);
    await aplicacion.init();
  });

  afterAll(async () => {
    await aplicacion.close();
  });

  it('renderiza el layout y los parciales con español predeterminado', async () => {
    const respuesta = await request(aplicacion.getHttpServer())
      .get('/')
      .set('Accept-Language', 'fr-FR,fr;q=0.9')
      .expect(200)
      .expect('Content-Type', /html/);
    const documento = new JSDOM(respuesta.text).window.document;

    expect(documento.documentElement).toHaveAttribute('lang', 'es');
    expect(documento.title).toBe('Transportistas');
    expect(
      documento.querySelector('meta[name="viewport"]'),
    ).toBeInTheDocument();
    expect(
      documento.querySelector('link[href="/css/tailwind.css"]'),
    ).toBeInTheDocument();
    expect(documento.querySelector('header')).toBeInTheDocument();
    expect(documento.querySelector('footer')).toHaveTextContent('CicloHub');
    expect(
      documento.querySelector('[data-cy="titulo-inicio"]'),
    ).toHaveTextContent('Aplicación de transportistas');
    expect(
      documento.querySelector('[data-cy="selector-idioma"]'),
    ).toBeInTheDocument();
    expect(respuesta.headers.vary).toContain('Accept-Language');
  });

  it('detecta el inglés del navegador si no hay selección explícita', async () => {
    const respuesta = await request(aplicacion.getHttpServer())
      .get('/')
      .set('Accept-Language', 'en-US,en;q=0.9')
      .expect(200);
    const documento = new JSDOM(respuesta.text).window.document;

    expect(documento.documentElement).toHaveAttribute('lang', 'en');
    expect(documento.title).toBe('Transportistas');
    expect(
      documento.querySelector('[data-cy="titulo-inicio"]'),
    ).toHaveTextContent('Transportistas application');
  });

  it('prioriza el idioma del selector sobre Accept-Language', async () => {
    const respuesta = await request(aplicacion.getHttpServer())
      .get('/?lang=en')
      .set('Accept-Language', 'es')
      .expect(200);
    const documento = new JSDOM(respuesta.text).window.document;

    expect(documento.documentElement).toHaveAttribute('lang', 'en');
    expect(documento.querySelector('[data-cy="idioma-en"]')).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('ignora un idioma de URL no admitido y detecta el idioma del navegador', async () => {
    const respuesta = await request(aplicacion.getHttpServer())
      .get('/?lang=fr')
      .set('Accept-Language', 'en')
      .expect(200);
    const documento = new JSDOM(respuesta.text).window.document;

    expect(documento.documentElement).toHaveAttribute('lang', 'en');
  });
});
