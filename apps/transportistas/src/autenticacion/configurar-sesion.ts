import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import session from 'express-session';
import { SesionFilter } from './api/sesion.filter';

const DURACION_SESION_MS = 60 * 60 * 1000;

/** Pasa el usuario de la sesión a todas las vistas. */
function usuarioEnVistas(
  peticion: Request,
  respuesta: Response,
  siguiente: NextFunction,
): void {
  const { locals } = respuesta;
  locals.usuario = peticion.session.usuario;
  siguiente();
}

/** Sesión con cookie. Sin SESSION_SECRET la aplicación no arranca. */
export function configurarSesion(aplicacion: NestExpressApplication): void {
  aplicacion.use(
    session({
      secret: aplicacion
        .get(ConfigService)
        .getOrThrow<string>('SESSION_SECRET'),
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: DURACION_SESION_MS,
      },
    }),
  );
  aplicacion.use(usuarioEnVistas);
  aplicacion.useGlobalFilters(new SesionFilter());
}
