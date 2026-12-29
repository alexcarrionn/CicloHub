import type { HttpService } from '@nestjs/axios';
import { ServiceUnavailableException } from '@nestjs/common';
import { Observable, of, throwError } from 'rxjs';
import {
  COLECCIONES,
  RepositorioTrasladosJsonServer,
} from './repositorio-traslados-json-server';

const RECOGIDA = new Date('2026-12-28T09:00:00Z');
const ENTREGA = new Date('2026-12-28T09:40:00Z');

function crearHttp(respuestas: { get?: unknown } = {}) {
  const http = {
    get: jest.fn((_ruta: string): Observable<{ data: unknown }> =>
      of({ data: respuestas.get ?? [] }),
    ),
    post: jest.fn(() => of({ data: {} })),
    put: jest.fn(() => of({ data: {} })),
    delete: jest.fn(() => of({ data: {} })),
  };
  return {
    http,
    repositorio: new RepositorioTrasladosJsonServer(
      http as unknown as HttpService,
    ),
  };
}

describe('RepositorioTrasladosJsonServer', () => {
  it('bicisEnTransitoDe convierte la fecha guardada en Date', async () => {
    const { http, repositorio } = crearHttp({
      get: [
        {
          id: '7',
          transportistaId: 't-1',
          bicicletaId: 'bici-1',
          estacionOrigenId: 'e-1',
          recogidaEn: RECOGIDA.toISOString(),
        },
      ],
    });

    expect(await repositorio.bicisEnTransitoDe('t-1')).toEqual([
      {
        transportistaId: 't-1',
        bicicletaId: 'bici-1',
        estacionOrigenId: 'e-1',
        recogidaEn: RECOGIDA,
      },
    ]);
    expect(http.get).toHaveBeenCalledWith(COLECCIONES.bicisEnTransito, {
      params: { transportistaId: 't-1' },
    });
  });

  it('guardarRecogida guarda la bici con la fecha en ISO', async () => {
    const { http, repositorio } = crearHttp();

    await repositorio.guardarRecogida({
      transportistaId: 't-1',
      bicicletaId: 'bici-1',
      estacionOrigenId: 'e-1',
      recogidaEn: RECOGIDA,
    });

    expect(http.post).toHaveBeenCalledWith(COLECCIONES.bicisEnTransito, {
      transportistaId: 't-1',
      bicicletaId: 'bici-1',
      estacionOrigenId: 'e-1',
      recogidaEn: RECOGIDA.toISOString(),
    });
  });

  const TRASLADO = {
    transportistaId: 't-1',
    bicicletaId: 'bici-1',
    estacionOrigenId: 'e-1',
    estacionDestinoId: 'e-2',
    recogidaEn: RECOGIDA,
    fecha: ENTREGA,
  };
  const ID_TRASLADO = `bici-1_${RECOGIDA.toISOString()}`;
  const TRASLADO_GUARDADO = {
    ...TRASLADO,
    id: ID_TRASLADO,
    recogidaEn: RECOGIDA.toISOString(),
    fecha: ENTREGA.toISOString(),
  };

  it('guardarEntrega guarda el traslado con un id fijo y borra la bici de las bicis en tránsito', async () => {
    const { http, repositorio } = crearHttp({ get: [{ id: '7' }] });

    await repositorio.guardarEntrega(TRASLADO);

    expect(http.post).toHaveBeenCalledWith(
      COLECCIONES.traslados,
      TRASLADO_GUARDADO,
    );
    expect(http.put).not.toHaveBeenCalled();
    expect(http.get).toHaveBeenCalledWith(COLECCIONES.bicisEnTransito, {
      params: { transportistaId: 't-1', bicicletaId: 'bici-1' },
    });
    expect(http.delete).toHaveBeenCalledWith(
      `${COLECCIONES.bicisEnTransito}/7`,
    );
  });

  describe('guardarEntrega cuando json-server rechaza el traslado', () => {
    const rechazado = () => throwError(() => new Error('duplicate id'));

    it('si ya existe es un reintento: lo sustituye en vez de duplicarlo y quita la bici de la lista', async () => {
      const { http, repositorio } = crearHttp();
      http.post.mockReturnValue(rechazado());
      http.get.mockImplementation((ruta: string) =>
        of({
          data:
            ruta === COLECCIONES.traslados
              ? [TRASLADO_GUARDADO]
              : [{ id: '7' }],
        }),
      );

      await repositorio.guardarEntrega(TRASLADO);

      expect(http.get).toHaveBeenCalledWith(COLECCIONES.traslados, {
        params: { id: ID_TRASLADO },
      });
      expect(http.put).toHaveBeenCalledWith(
        `${COLECCIONES.traslados}/${encodeURIComponent(ID_TRASLADO)}`,
        TRASLADO_GUARDADO,
      );
      expect(http.delete).toHaveBeenCalledWith(
        `${COLECCIONES.bicisEnTransito}/7`,
      );
    });

    it('si no existe, es que json-server ha fallado: lanza 503 y no quita la bici', async () => {
      const { http, repositorio } = crearHttp({ get: [] });
      http.post.mockReturnValue(rechazado());

      await expect(repositorio.guardarEntrega(TRASLADO)).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(http.put).not.toHaveBeenCalled();
      expect(http.delete).not.toHaveBeenCalled();
    });
  });

  it('guardarRecogida quita la bici de la lista de otro transportista antes de apuntarla', async () => {
    const { http, repositorio } = crearHttp({ get: [{ id: '9' }] });

    await repositorio.guardarRecogida({
      transportistaId: 't-1',
      bicicletaId: 'bici-1',
      estacionOrigenId: 'e-1',
      recogidaEn: RECOGIDA,
    });

    expect(http.get).toHaveBeenCalledWith(COLECCIONES.bicisEnTransito, {
      params: { bicicletaId: 'bici-1' },
    });
    expect(http.delete).toHaveBeenCalledWith(
      `${COLECCIONES.bicisEnTransito}/9`,
    );
    expect(http.post).toHaveBeenCalledTimes(1);
  });

  it('si json-server no responde, lanza 503', async () => {
    const { http, repositorio } = crearHttp();
    http.get.mockReturnValue(throwError(() => new Error('ECONNREFUSED')));

    await expect(repositorio.bicisEnTransitoDe('t-1')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
