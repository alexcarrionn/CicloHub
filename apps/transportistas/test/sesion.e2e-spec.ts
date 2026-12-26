import { HttpService } from '@nestjs/axios';
import { Controller, Get, HttpStatus, UseGuards } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { compare } from 'bcryptjs';
import request, { type Response } from 'supertest';
import { AppModule } from '../src/app.module';
import { INTENTOS_LOGIN_POR_VENTANA } from '../src/autenticacion/api/limite-login.middleware';
import { SesionGuard } from '../src/autenticacion/api/sesion.guard';
import { configurarAplicacion } from '../src/configurar-aplicacion';
import { REGISTROS_POR_VENTANA } from '../src/transportistas/api/limite-registro.middleware';
import { crearJsonServerSimulado } from './json-server-simulado';

const REGISTRO = {
  nombreCompleto: 'Lucía Martín Gómez',
  email: 'lucia@ejemplo.es',
  contrasena: 'contrasena-de-ejemplo',
};

// Ruta privada que solo existe en esta prueba: las de la app llegan con las
// estaciones y los traslados.
@Controller('privada')
@UseGuards(SesionGuard)
class ControladorPrivado {
  @Get()
  ver(): string {
    return 'contenido privado';
  }
}

describe('Registro y sesión del transportista', () => {
  let aplicacion: NestExpressApplication;
  let jsonServer: ReturnType<typeof crearJsonServerSimulado>;

  const registrar = (datos: typeof REGISTRO) =>
    request(aplicacion.getHttpServer()).post('/registro?lang=es').send(datos);

  const entrar = ({ email, contrasena }: typeof REGISTRO) =>
    request(aplicacion.getHttpServer())
      .post('/login?lang=es')
      .send({ email, contrasena });

  const cookieSesion = (respuesta: Response) =>
    respuesta
      .get('Set-Cookie')
      ?.find((cookie) => cookie.startsWith('connect.sid='));

  const verRuta = (ruta: string, cookie = '') =>
    request(aplicacion.getHttpServer()).get(ruta).set('Cookie', cookie);

  /** Gasta los intentos permitidos, comprobando lo que responde cada uno. */
  const agotar = async (
    veces: number,
    estado: HttpStatus,
    enviar: () => request.Test,
  ) => {
    const respuestas = await Promise.all(Array.from({ length: veces }, enviar));
    expect(respuestas.map(({ status }) => status)).toEqual(
      Array(veces).fill(estado),
    );
  };

  beforeEach(async () => {
    jsonServer = crearJsonServerSimulado();
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ControladorPrivado],
    })
      .overrideProvider(HttpService)
      .useValue(jsonServer)
      .compile();
    aplicacion = modulo.createNestApplication<NestExpressApplication>();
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

    expect(respuesta.body).toHaveProperty('errores', {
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

    expect(respuesta.body).toHaveProperty('errores', {
      nombreCompleto: 'Escribe tu nombre completo.',
      email: 'Escribe tu email.',
      contrasena: 'Escribe una contraseña.',
    });
    expect(jsonServer.transportistas).toHaveLength(0);
  });

  it('inicia sesión con una cookie y entra en la aplicación', async () => {
    await registrar(REGISTRO).expect(HttpStatus.CREATED);

    const cookie = cookieSesion(await entrar(REGISTRO).expect(HttpStatus.OK));

    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    const portada = await verRuta('/', cookie).expect(HttpStatus.OK);
    expect(portada.text).toContain(REGISTRO.nombreCompleto);
    expect(portada.text).toContain('Cerrar sesión');
    await verRuta('/privada', cookie).expect(HttpStatus.OK);
  });

  it('da el mismo error si falla el email o la contraseña', async () => {
    await registrar(REGISTRO).expect(HttpStatus.CREATED);

    const sinCuenta = await entrar({
      ...REGISTRO,
      email: 'otra@ejemplo.es',
    }).expect(HttpStatus.UNAUTHORIZED);
    const malaContrasena = await entrar({
      ...REGISTRO,
      contrasena: 'otra-contrasena',
    }).expect(HttpStatus.UNAUTHORIZED);

    expect(sinCuenta.body).toHaveProperty(
      'message',
      'El email o la contraseña no son correctos.',
    );
    expect(malaContrasena.body).toEqual(sinCuenta.body);
    expect(cookieSesion(sinCuenta)).toBeUndefined();
    expect(cookieSesion(malaContrasena)).toBeUndefined();
  });

  it('lleva al login si se pide una ruta protegida sin sesión', async () => {
    await verRuta('/privada')
      .expect(HttpStatus.SEE_OTHER)
      .expect('Location', '/login');
  });

  it('cierra la sesión y la cookie antigua deja de valer', async () => {
    await registrar(REGISTRO).expect(HttpStatus.CREATED);
    const cookie = cookieSesion(await entrar(REGISTRO).expect(HttpStatus.OK));
    if (!cookie) throw new Error('El login no ha devuelto la cookie');

    await request(aplicacion.getHttpServer())
      .post('/logout')
      .set('Cookie', cookie)
      .expect(HttpStatus.OK);

    await verRuta('/privada', cookie)
      .expect(HttpStatus.SEE_OTHER)
      .expect('Location', '/login');
  });

  it('corta los intentos de inicio de sesión al pasarse del límite', async () => {
    await registrar(REGISTRO).expect(HttpStatus.CREATED);
    const credencialesMalas = { ...REGISTRO, contrasena: 'otra-contrasena' };
    await agotar(INTENTOS_LOGIN_POR_VENTANA, HttpStatus.UNAUTHORIZED, () =>
      entrar(credencialesMalas),
    );

    // Ni con la contraseña correcta: se corta antes de comprobarla.
    const respuesta = await entrar(REGISTRO).expect(
      HttpStatus.TOO_MANY_REQUESTS,
    );

    expect(respuesta.body).toHaveProperty(
      'message',
      'Demasiados intentos. Espera un poco y vuelve a probar.',
    );
    expect(respuesta.headers).toHaveProperty('retry-after');
    expect(cookieSesion(respuesta)).toBeUndefined();
  });

  it('corta los registros al pasarse del límite y no guarda nada', async () => {
    await registrar(REGISTRO).expect(HttpStatus.CREATED);
    await agotar(REGISTROS_POR_VENTANA - 1, HttpStatus.CONFLICT, () =>
      registrar(REGISTRO),
    );

    const respuesta = await registrar({
      ...REGISTRO,
      email: 'otra@ejemplo.es',
    }).expect(HttpStatus.TOO_MANY_REQUESTS);

    expect(respuesta.body).toHaveProperty(
      'message',
      'Demasiados intentos. Espera un poco y vuelve a probar.',
    );
    expect(jsonServer.transportistas).toHaveLength(1);
  });
});
