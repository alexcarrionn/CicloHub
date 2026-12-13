import {
  PUERTO_GATEWAY,
  PUERTOS_SERVICIOS,
  puertoServicio,
  SERVICIOS,
  urlServicio,
  variableUrlServicio,
} from './servicios';

describe('servicios', () => {
  it('da un puerto distinto a cada servicio y a la pasarela', () => {
    const puertos = [PUERTO_GATEWAY, ...Object.values(PUERTOS_SERVICIOS)];
    expect(new Set(puertos).size).toBe(puertos.length);
  });

  it('forma el nombre de la variable de la URL del servicio', () => {
    expect(variableUrlServicio(SERVICIOS.ESTACIONES_BICI)).toBe(
      'ESTACIONES_BICI_URL',
    );
  });

  it('toma la URL del servicio de su variable de entorno, sin barra final', () => {
    expect(
      urlServicio(SERVICIOS.PRESTAMOS, {
        PRESTAMOS_URL: 'http://prestamos:3000/',
      }),
    ).toBe('http://prestamos:3000');
  });

  it('usa localhost con el puerto por defecto si no hay variable', () => {
    expect(urlServicio(SERVICIOS.INCIDENCIAS, {})).toBe(
      'http://localhost:3004',
    );
  });

  it('escucha en PORT si está definido y si no en su puerto por defecto', () => {
    expect(puertoServicio(SERVICIOS.USUARIOS, { PORT: '3000' })).toBe(3000);
    expect(puertoServicio(SERVICIOS.USUARIOS, {})).toBe(3001);
    expect(puertoServicio(SERVICIOS.USUARIOS, { PORT: 'abc' })).toBe(3001);
  });
});
