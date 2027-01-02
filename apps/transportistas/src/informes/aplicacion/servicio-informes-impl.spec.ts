import { ServiceUnavailableException } from '@nestjs/common';
import { Readable } from 'node:stream';
import {
  ACTIVIDAD_CON_DATOS,
  FECHA_INFORME,
  TRANSPORTISTA,
} from '../../../test/datos/actividad';
import { CatalogoEnMemoria, MAYOR } from '../../../test/datos/estaciones';
import { ActividadNoDisponibleError } from '../../actividad/dominio/actividad-no-disponible.error';
import type { InformeTransportista } from '../dominio/informe-transportista';
import type { RepositorioActividad } from '../../actividad/dominio/repositorio-actividad';
import type { GeneradorInformePdf } from './generador-informe-pdf';
import { ServicioInformesImpl } from './servicio-informes-impl';

describe('ServicioInformesImpl', () => {
  const pdf = Readable.from(['%PDF']);
  let obtenerDe: jest.Mock;
  let generar: jest.Mock;
  let servicio: ServicioInformesImpl;
  let catalogo: CatalogoEnMemoria;

  beforeEach(() => {
    obtenerDe = jest.fn().mockResolvedValue(ACTIVIDAD_CON_DATOS);
    generar = jest.fn().mockResolvedValue(pdf);
    const repositorio: RepositorioActividad = { obtenerDe };
    const generador: GeneradorInformePdf = { generar };
    catalogo = new CatalogoEnMemoria();
    servicio = new ServicioInformesImpl(
      repositorio,
      generador,
      { ahora: () => FECHA_INFORME },
      catalogo,
    );
  });

  function informeGenerado(): InformeTransportista {
    const [informe] = generar.mock.calls[0] as [InformeTransportista, string];
    return informe;
  }

  it('lee la actividad del transportista de la sesión y genera el PDF', async () => {
    const resultado = await servicio.generarInforme(TRANSPORTISTA, 'es');

    expect(resultado).toBe(pdf);
    expect(obtenerDe).toHaveBeenCalledWith('transportista-1');
    const [informe, idioma] = generar.mock.calls[0] as [
      InformeTransportista,
      string,
    ];
    expect(idioma).toBe('es');
    expect(informe.transportista).toEqual(TRANSPORTISTA);
    expect(informe.generadoEn).toBe(FECHA_INFORME);
    expect(informe.totalTraslados).toBe(3);
    expect(informe.estacionesInscritas).toEqual(
      ACTIVIDAD_CON_DATOS.estacionesInscritas,
    );
  });

  it('si no se pueden leer los datos, falla sin crear el PDF', async () => {
    obtenerDe.mockRejectedValue(new ActividadNoDisponibleError());

    await expect(
      servicio.generarInforme(TRANSPORTISTA, 'es'),
    ).rejects.toBeInstanceOf(ActividadNoDisponibleError);
    expect(generar).not.toHaveBeenCalled();
  });

  it('añade los datos de CicloHub de cada estación inscrita', async () => {
    obtenerDe.mockResolvedValue({
      ...ACTIVIDAD_CON_DATOS,
      estacionesInscritas: [MAYOR.id, 'estacion-dada-de-baja'],
    });

    await servicio.generarInforme(TRANSPORTISTA, 'es');

    const informe = informeGenerado();
    expect(informe.conDatosDeEstaciones).toBe(true);
    expect(informe.detalleEstacionesInscritas).toEqual([
      {
        id: MAYOR.id,
        datos: {
          nombre: 'Plaza Mayor, 1',
          codigoPostal: '30001',
          capacidad: 12,
          tieneHuecosLibres: false,
        },
      },
      { id: 'estacion-dada-de-baja', datos: null },
    ]);
  });

  it('si CicloHub no responde, genera el informe solo con los identificadores', async () => {
    catalogo.fallo = new ServiceUnavailableException();

    await expect(servicio.generarInforme(TRANSPORTISTA, 'es')).resolves.toBe(
      pdf,
    );

    const informe = informeGenerado();
    expect(informe.conDatosDeEstaciones).toBe(false);
    expect(informe.estacionesInscritas).toEqual(
      ACTIVIDAD_CON_DATOS.estacionesInscritas,
    );
  });

  it('sin estaciones inscritas no consulta CicloHub', async () => {
    obtenerDe.mockResolvedValue({
      ...ACTIVIDAD_CON_DATOS,
      estacionesInscritas: [],
    });
    const listar = jest.spyOn(catalogo, 'listar');

    await servicio.generarInforme(TRANSPORTISTA, 'es');

    expect(listar).not.toHaveBeenCalled();
    expect(informeGenerado().conDatosDeEstaciones).toBe(true);
  });

  it('un fallo inesperado del catálogo no se oculta', async () => {
    catalogo.fallo = new Error('fallo inesperado');

    await expect(servicio.generarInforme(TRANSPORTISTA, 'es')).rejects.toThrow(
      'fallo inesperado',
    );
    expect(generar).not.toHaveBeenCalled();
  });
});
