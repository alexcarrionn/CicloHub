import type { Request } from 'express';
import 'express-session';

/** Lo único que se guarda en la sesión: ni el email ni el hash. */
export interface UsuarioSesion {
  id: string;
  nombre: string;
}

declare module 'express-session' {
  interface SessionData {
    usuario: UsuarioSesion;
  }
}

/** Nombre por defecto de la cookie de express-session. */
export const COOKIE_SESION = 'connect.sid';

/**
 * Guarda el usuario en una sesión con un identificador nuevo. Así no sirve de
 * nada conocer el que había antes de entrar (fijación de sesión).
 */
export function iniciarSesion(
  peticion: Request,
  usuario: UsuarioSesion,
): Promise<void> {
  return new Promise((resolve, reject) => {
    peticion.session.regenerate((errorAlRegenerar?: Error | null) => {
      if (errorAlRegenerar) {
        reject(errorAlRegenerar);
        return;
      }
      // regenerate() cambia peticion.session: hay que leerla después.
      const { session } = peticion;
      session.usuario = usuario;
      session.save((errorAlGuardar?: Error | null) => {
        if (errorAlGuardar) reject(errorAlGuardar);
        else resolve();
      });
    });
  });
}

/** Borra la sesión en el servidor: la cookie que la señalaba deja de valer. */
export function cerrarSesion(peticion: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    peticion.session.destroy((error?: Error | null) => {
      if (error) reject(error);
      else resolve();
    });
  });
}
