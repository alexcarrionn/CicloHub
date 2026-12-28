import { ApiCicloHubEnMemoria } from '../../../test/dobles/api-ciclohub-en-memoria';
import { RepositorioTrasladosEnMemoria } from '../../../test/dobles/repositorio-traslados-en-memoria';
import {
  BICI,
  ESTACION_DESTINO,
  ESTACION_LLENA,
  ESTACION_ORIGEN,
  HORA_ENTREGA,
  HORA_RECOGIDA,
  OTRA_BICI,
} from '../../../test/datos/traslados';
import { ErrorTraslado } from '../dominio/errores/error-traslado';
import { ServicioTrasladosImpl } from './servicio-traslados-impl';

const TRANSPORTISTA = 't-1';

describe('ServicioTrasladosImpl', () => {
  let repositorio: RepositorioTrasladosEnMemoria;
  let api: ApiCicloHubEnMemoria;
  let ahora: Date;
  let servicio: ServicioTrasladosImpl;

  const solicitud = (estacionId: string, bicicletaId = BICI) => ({
    transportistaId: TRANSPORTISTA,
    estacionId,
    bicicletaId,
  });

  beforeEach(() => {
    repositorio = new RepositorioTrasladosEnMemoria();
    api = new ApiCicloHubEnMemoria();
    api.bicis.set(BICI, { estado: 'DISPONIBLE', estacionId: ESTACION_ORIGEN });
    api.huecosLibres.set(ESTACION_DESTINO, 3);
    ahora = HORA_RECOGIDA;
    servicio = new ServicioTrasladosImpl(repositorio, api, {
      ahora: () => ahora,
    });
  });

  describe('recoger', () => {
    it('pasa la bici a EN_TRANSITO y la añade a mis bicis en tránsito', async () => {
      const resultado = await servicio.recoger(solicitud(ESTACION_ORIGEN));

      expect(resultado.isRight() && resultado.value).toEqual([
        {
          transportistaId: TRANSPORTISTA,
          bicicletaId: BICI,
          estacionOrigenId: ESTACION_ORIGEN,
          recogidaEn: HORA_RECOGIDA,
        },
      ]);
      expect(api.bicis.get(BICI)?.estado).toBe('EN_TRANSITO');
    });

    it('si CicloHub no la deja recoger, no la apunta en tránsito', async () => {
      api.bicis.set(BICI, { estado: 'ALQUILADA' });

      const resultado = await servicio.recoger(solicitud(ESTACION_ORIGEN));

      expect(resultado.value).toEqual(ErrorTraslado.biciNoDisponible());
      expect(repositorio.bicisEnTransito).toHaveLength(0);
    });
  });

  describe('dejar', () => {
    beforeEach(async () => {
      await servicio.recoger(solicitud(ESTACION_ORIGEN));
      ahora = HORA_ENTREGA;
    });

    it('deja la bici, la saca de mis bicis en tránsito y guarda el traslado', async () => {
      const resultado = await servicio.dejar(solicitud(ESTACION_DESTINO));

      expect(resultado.isRight() && resultado.value).toEqual([]);
      expect(api.bicis.get(BICI)).toEqual({
        estado: 'DISPONIBLE',
        estacionId: ESTACION_DESTINO,
      });
      expect(repositorio.traslados).toEqual([
        {
          transportistaId: TRANSPORTISTA,
          bicicletaId: BICI,
          estacionOrigenId: ESTACION_ORIGEN,
          estacionDestinoId: ESTACION_DESTINO,
          fecha: HORA_ENTREGA,
        },
      ]);
    });

    it('devuelve las demás bicis que siguen en tránsito', async () => {
      api.bicis.set(OTRA_BICI, {
        estado: 'DISPONIBLE',
        estacionId: ESTACION_ORIGEN,
      });
      await servicio.recoger(solicitud(ESTACION_ORIGEN, OTRA_BICI));

      const resultado = await servicio.dejar(solicitud(ESTACION_DESTINO));

      expect(
        resultado.isRight() && resultado.value.map((b) => b.bicicletaId),
      ).toEqual([OTRA_BICI]);
    });

    it('no deja una bici que no está entre mis bicis en tránsito, ni llama a CicloHub', async () => {
      const entregar = jest.spyOn(api, 'entregar');

      const resultado = await servicio.dejar(
        solicitud(ESTACION_DESTINO, OTRA_BICI),
      );

      expect(resultado.value).toEqual(ErrorTraslado.biciNoEnTransito());
      expect(entregar).not.toHaveBeenCalled();
    });

    it('con la estación llena, la bici sigue en tránsito y no se guarda traslado', async () => {
      const resultado = await servicio.dejar(solicitud(ESTACION_LLENA));

      expect(resultado.value).toEqual(ErrorTraslado.estacionLlena());
      expect(repositorio.bicisEnTransito).toHaveLength(1);
      expect(repositorio.traslados).toHaveLength(0);
    });
  });
});
