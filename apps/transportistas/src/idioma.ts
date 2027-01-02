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
  menu: string;
  estaciones: string;
  buscarEstacion: string;
  ayudaBuscar: string;
  buscar: string;
  verTodas: string;
  sinResultados: string;
  misEstaciones: string;
  sinMisEstaciones: string;
  ningunaMiaCoincide: string;
  otrasEstaciones: string;
  sinOtrasEstaciones: string;
  verVistaLista: string;
  verVistaCuadricula: string;
  vistaLista: string;
  vistaCuadricula: string;
  codigoPostal: string;
  anclajes: string;
  inscribirme: string;
  desinscribirme: string;
  avisoInscrito: string;
  avisoDesinscrito: string;
  estacionNoEncontrada: string;
  estacionNoDisponible: string;
  ayudaNoDisponible: string;
  estacionNoInscrita: string;
  bicisEnTransito: string;
  sinBicisEnTransito: string;
  traslados: string;
  sinTraslados: string;
  misDatos: string;
  trasladosPorMes: string;
  descripcionTrasladosPorMes: string;
  etiquetaTraslados: string;
  ejeMeses: string;
  ocupacionEstaciones: string;
  descripcionOcupacionEstaciones: string;
  bicicletasAncladas: string;
  huecosLibresGrafica: string;
  ocupacionNoDisponible: string;
  detalleEstacion: string;
  verDetalles: string;
  estadoEstacion: string;
  estacionActiva: string;
  estacionBaja: string;
  anclajeOperativo: string;
  anclajeAveriado: string;
  biciDisponible: string;
  biciAlquilada: string;
  biciEnTransito: string;
  biciNoDisponible: string;
  biciBaja: string;
  biciEstadoNoDisponible: string;
  huecosLibres: string;
  bicisDisponibles: string;
  si: string;
  no: string;
  anclaje: string;
  bicicleta: string;
  sinBicicleta: string;
  misBicisEnTransito: string;
  estacionNoEncontradaDetalle: string;
  recogerBicicleta: string;
  dejarBicicleta: string;
  estacionOrigen: string;
  estacionDestino: string;
  estacionTrasladoNoDisponible: string;
  fechaTraslado: string;
  sinAnclajes: string;
  volverEstaciones: string;
  capacidad: string;
  capacidadUtil: string;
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
    menu: 'Menú',
    estaciones: 'Estaciones',
    buscarEstacion: 'Buscar una estación',
    ayudaBuscar: 'Por calle o código postal.',
    buscar: 'Buscar',
    verTodas: 'Ver todas las estaciones',
    sinResultados:
      'Ninguna estación coincide con la búsqueda. Prueba con otra calle o código postal.',
    misEstaciones: 'Mis estaciones',
    sinMisEstaciones:
      'Todavía no estás en ninguna estación. Inscríbete en las que te toquen.',
    ningunaMiaCoincide: 'Ninguna de tus estaciones coincide con la búsqueda.',
    otrasEstaciones: 'Otras estaciones',
    sinOtrasEstaciones: 'No hay más estaciones.',
    verVistaLista: 'Ver como lista',
    verVistaCuadricula: 'Ver como cuadrícula',
    vistaLista: 'Vista de lista',
    vistaCuadricula: 'Vista de cuadrícula',
    codigoPostal: 'Código postal',
    anclajes: 'Anclajes',
    inscribirme: 'Inscribirme',
    desinscribirme: 'Desinscribirme',
    avisoInscrito: 'Inscripción hecha',
    avisoDesinscrito: 'Ya no estás en la estación',
    estacionNoDisponible: 'Estación no disponible',
    ayudaNoDisponible:
      'CicloHub ya no ofrece esta estación. Puedes desinscribirte.',
    estacionNoEncontrada:
      'Esta estación ya no está disponible. Recarga la página.',
    estacionNoInscrita:
      'No estás en esta estación. Inscríbete para recoger o dejar bicis.',
    bicisEnTransito: 'Mis bicis en tránsito',
    sinBicisEnTransito: 'No tienes bicis en tránsito.',
    traslados: 'Mis traslados',
    sinTraslados: 'Todavía no has hecho ningún traslado.',
    misDatos: 'Mis datos',
    trasladosPorMes: 'Traslados por mes',
    descripcionTrasladosPorMes: 'Traslados completados en cada mes.',
    etiquetaTraslados: 'Traslados',
    ejeMeses: 'Mes',
    ocupacionEstaciones: 'Bicicletas y huecos libres',
    descripcionOcupacionEstaciones:
      'Bicicletas ancladas y huecos libres en tus estaciones inscritas.',
    bicicletasAncladas: 'Bicicletas',
    huecosLibresGrafica: 'Huecos libres',
    ocupacionNoDisponible:
      'No se ha podido consultar la ocupación de tus estaciones. Vuelve a intentarlo más tarde.',
    detalleEstacion: 'Detalle de estación',
    verDetalles: 'Ver detalles',
    estadoEstacion: 'Estado',
    estacionActiva: 'Activa',
    estacionBaja: 'Fuera de servicio',
    anclajeOperativo: 'Operativo',
    anclajeAveriado: 'Averiado',
    biciDisponible: 'Disponible',
    biciAlquilada: 'Alquilada',
    biciEnTransito: 'En tránsito',
    biciNoDisponible: 'No disponible',
    biciBaja: 'Dada de baja',
    biciEstadoNoDisponible: 'Estado no disponible',
    huecosLibres: 'Tiene huecos libres',
    bicisDisponibles: 'Tiene bicis disponibles',
    si: 'Sí',
    no: 'No',
    anclaje: 'Anclaje',
    bicicleta: 'Bicicleta',
    sinBicicleta: 'Sin bicicleta',
    misBicisEnTransito: 'Mis bicis en tránsito',
    estacionNoEncontradaDetalle: 'No se ha encontrado esta estación.',
    recogerBicicleta: 'Recoger',
    dejarBicicleta: 'Dejar aquí',
    estacionOrigen: 'Estación de origen',
    estacionDestino: 'Estación de destino',
    estacionTrasladoNoDisponible: 'Estación no disponible',
    fechaTraslado: 'Fecha',
    sinAnclajes: 'Esta estación no tiene anclajes.',
    volverEstaciones: 'Volver a mis estaciones',
    capacidad: 'Capacidad total',
    capacidadUtil: 'Anclajes operativos',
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
    menu: 'Menu',
    estaciones: 'Stations',
    buscarEstacion: 'Find a station',
    ayudaBuscar: 'By street or postcode.',
    buscar: 'Search',
    verTodas: 'See all stations',
    sinResultados:
      'No station matches your search. Try another street or postcode.',
    misEstaciones: 'My stations',
    sinMisEstaciones:
      'You are not registered at any station yet. Register at the ones you need.',
    ningunaMiaCoincide: 'None of your stations match the search.',
    otrasEstaciones: 'Other stations',
    sinOtrasEstaciones: 'There are no more stations.',
    verVistaLista: 'Show list view',
    verVistaCuadricula: 'Show grid view',
    vistaLista: 'List view',
    vistaCuadricula: 'Grid view',
    codigoPostal: 'Postcode',
    anclajes: 'Docks',
    inscribirme: 'Register',
    desinscribirme: 'Unregister',
    avisoInscrito: 'Registered at',
    avisoDesinscrito: 'No longer registered at',
    estacionNoDisponible: 'Station unavailable',
    ayudaNoDisponible:
      'CicloHub no longer offers this station. You can unregister.',
    estacionNoEncontrada:
      'This station is no longer available. Reload the page.',
    estacionNoInscrita:
      'You are not registered at this station. Register to pick up or drop off bikes.',
    bicisEnTransito: 'My bikes in transit',
    sinBicisEnTransito: 'You have no bikes in transit.',
    traslados: 'My transfers',
    sinTraslados: 'You have not made any transfers yet.',
    misDatos: 'My data',
    trasladosPorMes: 'Transfers per month',
    descripcionTrasladosPorMes: 'Completed transfers each month.',
    etiquetaTraslados: 'Transfers',
    ejeMeses: 'Month',
    ocupacionEstaciones: 'Bikes and free docks',
    descripcionOcupacionEstaciones:
      'Anchored bikes and free docks at your registered stations.',
    bicicletasAncladas: 'Bikes',
    huecosLibresGrafica: 'Free docks',
    ocupacionNoDisponible:
      'We could not check the occupancy of your stations. Try again later.',
    detalleEstacion: 'Station details',
    verDetalles: 'View details',
    estadoEstacion: 'Status',
    estacionActiva: 'Active',
    estacionBaja: 'Out of service',
    anclajeOperativo: 'Operational',
    anclajeAveriado: 'Faulty',
    biciDisponible: 'Available',
    biciAlquilada: 'Rented',
    biciEnTransito: 'In transit',
    biciNoDisponible: 'Unavailable',
    biciBaja: 'Retired',
    biciEstadoNoDisponible: 'Status unavailable',
    huecosLibres: 'Has free docks',
    bicisDisponibles: 'Has bikes available',
    si: 'Yes',
    no: 'No',
    anclaje: 'Dock',
    bicicleta: 'Bike',
    sinBicicleta: 'No bike',
    misBicisEnTransito: 'My bikes in transit',
    estacionNoEncontradaDetalle: 'This station could not be found.',
    recogerBicicleta: 'Pick up',
    dejarBicicleta: 'Drop off here',
    estacionOrigen: 'Origin station',
    estacionDestino: 'Destination station',
    estacionTrasladoNoDisponible: 'Station unavailable',
    fechaTraslado: 'Date',
    sinAnclajes: 'This station has no docks.',
    volverEstaciones: 'Back to my stations',
    capacidad: 'Total capacity',
    capacidadUtil: 'Operational docks',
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
