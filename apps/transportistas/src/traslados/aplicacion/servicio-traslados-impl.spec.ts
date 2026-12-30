import { Logger } from '@nestjs/common';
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
import { left } from '../../compartido/dominio/either';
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

    it('no recoge una bici que está en otra estación', async () => {
      const resultado = await servicio.recoger(solicitud(ESTACION_DESTINO));

      expect(resultado.value).toEqual(ErrorTraslado.biciNoDisponible());
      expect(api.bicis.get(BICI)).toEqual({
        estado: 'DISPONIBLE',
        estacionId: ESTACION_ORIGEN,
      });
      expect(repositorio.bicisEnTransito).toHaveLength(0);
    });

    describe('si json-server falla al apuntar la recogida', () => {
      const caido = new Error('json-server no responde');
      let registrarError: jest.SpyInstance;

      beforeEach(() => {
        jest.spyOn(repositorio, 'guardarRecogida').mockRejectedValue(caido);
        registrarError = jest
          .spyOn(Logger.prototype, 'error')
          .mockImplementation();
      });

      afterEach(() => {
        jest.restoreAllMocks();
      });

      it('vuelve a anclar la bici en su estación y deja pasar el error', async () => {
        await expect(servicio.recoger(solicitud(ESTACION_ORIGEN))).rejects.toBe(
          caido,
        );

        expect(api.bicis.get(BICI)).toEqual({
          estado: 'DISPONIBLE',
          estacionId: ESTACION_ORIGEN,
        });
        expect(registrarError).not.toHaveBeenCalled();
      });

      it('si CicloHub no la deja anclar, lo deja en el log con el id de la bici', async () => {
        jest
          .spyOn(api, 'entregar')
          .mockResolvedValue(left(ErrorTraslado.estacionLlena()));

        await expect(servicio.recoger(solicitud(ESTACION_ORIGEN))).rejects.toBe(
          caido,
        );

        expect(registrarError).toHaveBeenCalledWith(
          `La bici ${BICI} se ha quedado EN_TRANSITO sin transportista`,
        );
      });

      it('si CicloHub tampoco responde, lo deja en el log y el error es el de json-server', async () => {
        jest.spyOn(api, 'entregar').mockRejectedValue(new Error('caída'));

        await expect(servicio.recoger(solicitud(ESTACION_ORIGEN))).rejects.toBe(
          caido,
        );

        expect(registrarError).toHaveBeenCalledWith(
          `La bici ${BICI} se ha quedado EN_TRANSITO sin transportista`,
        );
      });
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
          recogidaEn: HORA_RECOGIDA,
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

    it('no la deja en la misma estación de la que se recogió, ni llama a CicloHub', async () => {
      const entregar = jest.spyOn(api, 'entregar');

      const resultado = await servicio.dejar(solicitud(ESTACION_ORIGEN));

      expect(resultado.value).toEqual(ErrorTraslado.mismaEstacion());
      expect(entregar).not.toHaveBeenCalled();
      expect(repositorio.bicisEnTransito).toHaveLength(1);
    });

    it('con la estación llena, la bici sigue en tránsito y no se guarda traslado', async () => {
      const resultado = await servicio.dejar(solicitud(ESTACION_LLENA));

      expect(resultado.value).toEqual(ErrorTraslado.estacionLlena());
      expect(repositorio.bicisEnTransito).toHaveLength(1);
      expect(repositorio.traslados).toHaveLength(0);
    });

    describe('si json-server falla al guardar el traslado', () => {
      const caido = new Error('json-server no responde');
      let registrarError: jest.SpyInstance;

      beforeEach(() => {
        jest.spyOn(repositorio, 'guardarEntrega').mockRejectedValue(caido);
        registrarError = jest
          .spyOn(Logger.prototype, 'error')
          .mockImplementation();
      });

      afterEach(() => {
        jest.restoreAllMocks();
      });

      it('la vuelve a recoger para que se pueda reintentar y deja pasar el error', async () => {
        await expect(servicio.dejar(solicitud(ESTACION_DESTINO))).rejects.toBe(
          caido,
        );

        expect(api.bicis.get(BICI)?.estado).toBe('EN_TRANSITO');
        expect(repositorio.bicisEnTransito).toHaveLength(1);
        expect(registrarError).not.toHaveBeenCalled();

        jest.restoreAllMocks();
        const reintento = await servicio.dejar(solicitud(ESTACION_DESTINO));
        expect(reintento.isRight()).toBe(true);
      });

      it('si CicloHub no la deja recoger, lo deja en el log con la bici, la estación y el transportista', async () => {
        jest
          .spyOn(api, 'recoger')
          .mockResolvedValue(left(ErrorTraslado.biciNoDisponible()));

        await expect(servicio.dejar(solicitud(ESTACION_DESTINO))).rejects.toBe(
          caido,
        );

        expect(registrarError).toHaveBeenCalledWith(
          `La bici ${BICI} está anclada en ${ESTACION_DESTINO} pero sigue en tránsito para ${TRANSPORTISTA}`,
        );
      });

      it('si CicloHub tampoco responde, lo deja en el log y el error es el de json-server', async () => {
        jest.spyOn(api, 'recoger').mockRejectedValue(new Error('caída'));

        await expect(servicio.dejar(solicitud(ESTACION_DESTINO))).rejects.toBe(
          caido,
        );

        expect(registrarError).toHaveBeenCalledTimes(1);
      });
    });
  });

  it('si otro transportista recoge la bici, ya no está en mi lista y no la puedo dejar', async () => {
    await servicio.recoger(solicitud(ESTACION_ORIGEN));
    // Sigue en mi lista por un fallo anterior, pero en CicloHub está anclada en el destino.
    api.bicis.set(BICI, { estado: 'DISPONIBLE', estacionId: ESTACION_DESTINO });
    await servicio.recoger({
      transportistaId: 't-2',
      estacionId: ESTACION_DESTINO,
      bicicletaId: BICI,
    });

    const resultado = await servicio.dejar(solicitud(ESTACION_LLENA));

    expect(resultado.value).toEqual(ErrorTraslado.biciNoEnTransito());
    expect(
      repositorio.bicisEnTransito.map((bici) => bici.transportistaId),
    ).toEqual(['t-2']);
  });
});
