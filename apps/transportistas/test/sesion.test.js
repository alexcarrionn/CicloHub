const { HttpService } = require('@nestjs/axios');
const { HttpStatus } = require('@nestjs/common');
const { Test } = require('@nestjs/testing');
const { compare } = require('bcryptjs');
const request = require('supertest');
const { AppModule } = require('../src/app.module');
const { configurarAplicacion } = require('../src/configurar-aplicacion');
const { crearJsonServerSimulado } = require('./json-server-simulado');

const REGISTRO = {
  nombreCompleto: 'Lucía Martín Gómez',
  email: 'lucia@ejemplo.es',
  contrasena: 'contrasena-de-ejemplo',
};

describe('Registro y sesión del transportista', () => {
  let aplicacion;
  let jsonServer;

  const registrar = (datos) =>
    request(aplicacion.getHttpServer()).post('/registro?lang=es').send(datos);

  beforeEach(async () => {
    jsonServer = crearJsonServerSimulado();
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HttpService)
      .useValue(jsonServer)
      .compile();
    aplicacion = modulo.createNestApplication();
    configurarAplicacion(aplicacion);
    await aplicacion.init();
  });

  afterEach(async () => {
    await aplicacion.close();
  });

  it('crea la cuenta y guarda la contraseña cifrada con bcryptjs', async () => {
    await registrar(REGISTRO).expect(HttpStatus.CREATED);

    expect(jsonServer.transportistas).toHaveLength(1);
    const [guardado] = jsonServer.transportistas;
    expect(guardado).toMatchObject({
      nombreCompleto: REGISTRO.nombreCompleto,
      email: REGISTRO.email,
    });
    expect(await compare(REGISTRO.contrasena, guardado.hashContrasena)).toBe(
      true,
    );
    expect(JSON.stringify(guardado)).not.toContain(REGISTRO.contrasena);
  });

  it('rechaza un email ya registrado y no guarda nada', async () => {
    await registrar(REGISTRO).expect(HttpStatus.CREATED);

    const respuesta = await registrar({
      ...REGISTRO,
      email: ' LUCIA@ejemplo.es ',
    }).expect(HttpStatus.CONFLICT);

    expect(respuesta.body.errores).toEqual({
      email: 'Este email ya está registrado.',
    });
    expect(jsonServer.transportistas).toHaveLength(1);
  });

  it('indica cada campo que falta y no guarda nada', async () => {
    const respuesta = await registrar({
      nombreCompleto: ' ',
      email: '',
      contrasena: '',
    }).expect(HttpStatus.BAD_REQUEST);

    expect(respuesta.body.errores).toEqual({
      nombreCompleto: 'Escribe tu nombre completo.',
      email: 'Escribe tu email.',
      contrasena: 'Escribe una contraseña.',
    });
    expect(jsonServer.transportistas).toHaveLength(0);
  });
});
