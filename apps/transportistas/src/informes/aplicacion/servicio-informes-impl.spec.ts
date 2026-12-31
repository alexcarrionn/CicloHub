import { Readable } from 'node:stream';
import {
  ACTIVIDAD_CON_DATOS,
  FECHA_INFORME,
  TRANSPORTISTA,
} from '../../../test/datos/actividad';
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

  beforeEach(() => {
    obtenerDe = jest.fn().mockResolvedValue(ACTIVIDAD_CON_DATOS);
    generar = jest.fn().mockResolvedValue(pdf);
    const repositorio: RepositorioActividad = { obtenerDe };
    const generador: GeneradorInformePdf = { generar };
    servicio = new ServicioInformesImpl(repositorio, generador, {
      ahora: () => FECHA_INFORME,
    });
  });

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
});
