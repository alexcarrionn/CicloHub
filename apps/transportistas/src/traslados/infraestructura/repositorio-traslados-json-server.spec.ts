import type { HttpService } from '@nestjs/axios';
import { ServiceUnavailableException } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import {
  COLECCIONES,
  RepositorioTrasladosJsonServer,
} from './repositorio-traslados-json-server';

const RECOGIDA = new Date('2026-12-28T09:00:00Z');
const ENTREGA = new Date('2026-12-28T09:40:00Z');

function crearHttp(respuestas: { get?: unknown } = {}) {
  const http = {
    get: jest.fn(() => of({ data: respuestas.get ?? [] })),
    post: jest.fn(() => of({ data: {} })),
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

  it('guardarEntrega guarda el traslado y borra la bici de las bicis en tránsito', async () => {
    const { http, repositorio } = crearHttp({ get: [{ id: '7' }] });

    await repositorio.guardarEntrega({
      transportistaId: 't-1',
      bicicletaId: 'bici-1',
      estacionOrigenId: 'e-1',
      estacionDestinoId: 'e-2',
      fecha: ENTREGA,
    });

    expect(http.post).toHaveBeenCalledWith(COLECCIONES.traslados, {
      transportistaId: 't-1',
      bicicletaId: 'bici-1',
      estacionOrigenId: 'e-1',
      estacionDestinoId: 'e-2',
      fecha: ENTREGA.toISOString(),
    });
    expect(http.get).toHaveBeenCalledWith(COLECCIONES.bicisEnTransito, {
      params: { transportistaId: 't-1', bicicletaId: 'bici-1' },
    });
    expect(http.delete).toHaveBeenCalledWith(
      `${COLECCIONES.bicisEnTransito}/7`,
    );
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
