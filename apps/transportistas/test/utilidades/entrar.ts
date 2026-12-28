import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { COOKIE_SESION } from '../../src/autenticacion/api/sesion';

/** Registra una cuenta, entra con ella y devuelve la cookie de la sesión. */
export async function registrarYEntrar(
  servidor: App,
  email: string,
): Promise<string> {
  const contrasena = 'contrasena-de-ejemplo';
  await request(servidor)
    .post('/registro')
    .send({ nombreCompleto: 'Lucía Martín Gómez', email, contrasena })
    .expect(HttpStatus.CREATED);
  const login = await request(servidor)
    .post('/login')
    .send({ email, contrasena })
    .expect(HttpStatus.OK);
  const cookie = login
    .get('Set-Cookie')
    ?.find((valor) => valor.startsWith(`${COOKIE_SESION}=`));
  if (!cookie) throw new Error('El login no ha devuelto la cookie');
  return cookie;
}
