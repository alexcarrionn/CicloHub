import { dirname, join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configurarAplicacion } from './configurar-aplicacion';

describe('configurarAplicacion', () => {
  it('registra Handlebars, las vistas y los recursos estáticos', () => {
    const motorExpress = jest.fn();
    const establecerDirectorioVistas = jest.fn();
    const establecerMotorVistas = jest.fn();
    const establecerRecursosEstaticos = jest.fn();
    const handlebars = {
      create: jest.fn().mockReturnValue({ engine: motorExpress }),
    };
    const instanciaExpress = { engine: jest.fn() };
    const aplicacion = {
      getHttpAdapter: () => ({ getInstance: () => instanciaExpress }),
      setBaseViewsDir: establecerDirectorioVistas,
      setViewEngine: establecerMotorVistas,
      useStaticAssets: establecerRecursosEstaticos,
      get: () => ({ getOrThrow: () => 'secreto-de-prueba' }),
      use: jest.fn(),
      useGlobalFilters: jest.fn(),
    } as unknown as NestExpressApplication;

    configurarAplicacion(aplicacion, handlebars);

    expect(handlebars.create).toHaveBeenCalledWith({
      defaultLayout: 'principal',
      extname: '.hbs',
      layoutsDir: join(__dirname, '..', 'views', 'layouts'),
      partialsDir: join(__dirname, '..', 'views', 'partials'),
    });
    expect(instanciaExpress.engine).toHaveBeenCalledWith(
      'hbs',
      expect.any(Function),
    );
    expect(establecerDirectorioVistas).toHaveBeenCalledWith(
      join(__dirname, '..', 'views'),
    );
    expect(establecerMotorVistas).toHaveBeenCalledWith('hbs');
    expect(establecerRecursosEstaticos).toHaveBeenCalledWith(
      join(__dirname, '..', 'public'),
    );
    expect(establecerRecursosEstaticos).toHaveBeenCalledWith(
      dirname(require.resolve('chart.js')),
      { prefix: '/vendor/chart.js' },
    );
    expect(AppModule).toBeDefined();
  });
});
