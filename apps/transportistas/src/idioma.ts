import type { NextFunction, Request, Response } from 'express';
import type { CodigoErrorCampo } from './transportistas/api/error-http.mapper';

export type Idioma = 'es' | 'en';

export interface TextosAplicacion {
  nombreAplicacion: string;
  tituloPagina: string;
  descripcionInicio: string;
  etiquetaSelectorIdioma: string;
  opcionEspanol: string;
  opcionIngles: string;
  textoPie: string;
  iniciarSesion: string;
  crearCuenta: string;
  nombreCompleto: string;
  email: string;
  contrasena: string;
  ayudaContrasena: string;
  sinCuenta: string;
  conCuenta: string;
  cuentaCreada: string;
  cerrarSesion: string;
  credencialesIncorrectas: string;
  sesionNecesaria: string;
  revisaCampos: string;
  servidorNoDisponible: string;
  demasiadosIntentos: string;
  errores: Readonly<Record<CodigoErrorCampo, string>>;
}

export const TEXTOS: Readonly<Record<Idioma, TextosAplicacion>> = {
  es: {
    nombreAplicacion: 'Transportistas',
    tituloPagina: 'Aplicación de transportistas',
    descripcionInicio:
      'Inicia sesión para acceder a tus estaciones y a tus traslados.',
    etiquetaSelectorIdioma: 'Idioma',
    opcionEspanol: 'Español',
    opcionIngles: 'English',
    textoPie: 'CicloHub · Aplicación de transportistas',
    iniciarSesion: 'Iniciar sesión',
    crearCuenta: 'Crear cuenta',
    nombreCompleto: 'Nombre completo',
    email: 'Email',
    contrasena: 'Contraseña',
    ayudaContrasena: 'Al menos 8 caracteres.',
    sinCuenta: '¿No tienes cuenta?',
    conCuenta: '¿Ya tienes cuenta?',
    cuentaCreada: 'Cuenta creada. Ya puedes iniciar sesión.',
    cerrarSesion: 'Cerrar sesión',
    credencialesIncorrectas: 'El email o la contraseña no son correctos.',
    sesionNecesaria: 'Inicia sesión para continuar.',
    revisaCampos: 'Revisa los campos marcados.',
    servidorNoDisponible:
      'No hemos podido conectar. Espera un momento y vuelve a intentarlo.',
    demasiadosIntentos:
      'Demasiados intentos. Espera un poco y vuelve a probar.',
    errores: {
      nombreObligatorio: 'Escribe tu nombre completo.',
      emailObligatorio: 'Escribe tu email.',
      emailNoValido: 'Escribe un email válido, como nombre@ejemplo.es.',
      emailRepetido: 'Este email ya está registrado.',
      contrasenaObligatoria: 'Escribe una contraseña.',
      contrasenaCorta: 'La contraseña debe tener al menos 8 caracteres.',
    },
  },
  en: {
    nombreAplicacion: 'Transportistas',
    tituloPagina: 'Transportistas application',
    descripcionInicio: 'Log in to access your stations and transfers.',
    etiquetaSelectorIdioma: 'Language',
    opcionEspanol: 'Español',
    opcionIngles: 'English',
    textoPie: 'CicloHub · Transportistas application',
    iniciarSesion: 'Log in',
    crearCuenta: 'Create account',
    nombreCompleto: 'Full name',
    email: 'Email',
    contrasena: 'Password',
    ayudaContrasena: 'At least 8 characters.',
    sinCuenta: "Don't have an account?",
    conCuenta: 'Already have an account?',
    cuentaCreada: 'Account created. You can log in now.',
    cerrarSesion: 'Log out',
    credencialesIncorrectas: 'The email or password is incorrect.',
    sesionNecesaria: 'Log in to continue.',
    revisaCampos: 'Check the highlighted fields.',
    servidorNoDisponible: "We couldn't connect. Wait a moment and try again.",
    demasiadosIntentos: 'Too many attempts. Wait a while and try again.',
    errores: {
      nombreObligatorio: 'Enter your full name.',
      emailObligatorio: 'Enter your email.',
      emailNoValido: 'Enter a valid email, like name@example.com.',
      emailRepetido: 'This email is already registered.',
      contrasenaObligatoria: 'Enter a password.',
      contrasenaCorta: 'Your password must be at least 8 characters long.',
    },
  },
};

const COOKIE_IDIOMA = 'idioma';
const DURACION_COOKIE_IDIOMA_MS = 30 * 24 * 60 * 60 * 1000;

function esIdioma(valor: unknown): valor is Idioma {
  return valor === 'es' || valor === 'en';
}

/** Recuerda en una cookie el idioma elegido en el selector (`?lang=`). */
export function recordarIdioma(
  peticion: Request,
  respuesta: Response,
  siguiente: NextFunction,
): void {
  const { lang } = peticion.query;
  if (esIdioma(lang)) {
    respuesta.cookie(COOKIE_IDIOMA, lang, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: DURACION_COOKIE_IDIOMA_MS,
    });
  }
  siguiente();
}

export function resolverIdioma(
  idiomaSolicitado: unknown,
  idiomasAceptados: string | string[] | false,
): Idioma {
  if (esIdioma(idiomaSolicitado)) {
    return idiomaSolicitado;
  }

  const idiomasDelNavegador = Array.isArray(idiomasAceptados)
    ? idiomasAceptados
    : [idiomasAceptados];

  return idiomasDelNavegador.includes('en') ? 'en' : 'es';
}

/** Datos de idioma que necesitan el layout y los parciales en cualquier vista. */
export function crearModeloIdioma(peticion: Request) {
  const { lang } = peticion.query;
  const cookies = peticion.cookies as Record<string, unknown> | undefined;
  const idioma = resolverIdioma(
    esIdioma(lang) ? lang : cookies?.[COOKIE_IDIOMA],
    peticion.acceptsLanguages('es', 'en'),
  );

  return {
    idioma,
    textos: TEXTOS[idioma],
    esIdiomaEspanol: idioma === 'es',
  };
}
