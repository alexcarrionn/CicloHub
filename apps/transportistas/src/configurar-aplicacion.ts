import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { configurarSesion } from './autenticacion/configurar-sesion';
import { recordarIdioma } from './idioma';

interface OpcionesMotorVistas {
  defaultLayout: string;
  extname: string;
  layoutsDir: string;
  partialsDir: string;
}

interface MotorVistas {
  engine: unknown;
}

interface ModuloHandlebars {
  create(opciones: OpcionesMotorVistas): MotorVistas;
}

function cargarHandlebars(): ModuloHandlebars {
  const moduloHandlebars: unknown =
    createRequire(__filename)('express-handlebars');

  return moduloHandlebars as ModuloHandlebars;
}

// express-handlebars usa el callback de Express aunque su declaración devuelva una promesa.
function adaptarMotorExpress(
  motor: unknown,
): (
  ruta: string,
  opciones: object,
  callback: (error: Error | null, contenido?: string) => void,
) => void {
  return motor as (
    ruta: string,
    opciones: object,
    callback: (error: Error | null, contenido?: string) => void,
  ) => void;
}

export function configurarAplicacion(
  aplicacion: NestExpressApplication,
  handlebars: ModuloHandlebars = cargarHandlebars(),
): void {
  const directorioAplicacion = join(__dirname, '..');
  const motorVistas = handlebars.create({
    defaultLayout: 'principal',
    extname: '.hbs',
    layoutsDir: join(directorioAplicacion, 'views', 'layouts'),
    partialsDir: join(directorioAplicacion, 'views', 'partials'),
  });
  const instanciaExpress = aplicacion.getHttpAdapter().getInstance();
  instanciaExpress.engine('hbs', adaptarMotorExpress(motorVistas.engine));
  aplicacion.setBaseViewsDir(join(directorioAplicacion, 'views'));
  aplicacion.setViewEngine('hbs');
  aplicacion.useStaticAssets(join(directorioAplicacion, 'public'));
  // Axios para las vistas, servido desde la propia app y no desde un CDN.
  aplicacion.useStaticAssets(
    join(dirname(require.resolve('axios/package.json')), 'dist'),
    { prefix: '/vendor/axios' },
  );
  // Chart.js para las gráficas, también servido desde la propia app.
  aplicacion.useStaticAssets(dirname(require.resolve('chart.js')), {
    prefix: '/vendor/chart.js',
  });
  // Después de los estáticos, que no necesitan cookies ni sesión.
  aplicacion.use(cookieParser());
  aplicacion.use(recordarIdioma);
  configurarSesion(aplicacion);
}
