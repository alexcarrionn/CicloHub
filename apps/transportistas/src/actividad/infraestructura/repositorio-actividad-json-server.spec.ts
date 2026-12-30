import type { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { ActividadNoDisponibleError } from '../dominio/actividad-no-disponible.error';
import {
  aTraslado,
  RepositorioActividadJsonServer,
} from './repositorio-actividad-json-server';

const DB = {
  inscripciones: [
    { id: 'i1', transportistaId: 't1', estacionId: 'estacion-norte' },
  ],
  bicisEnTransito: [
    {
      id: 'b1',
      transportistaId: 't1',
      bicicletaId: 'bici-9',
      estacionOrigenId: 'estacion-norte',
      recogidaEn: '2026-12-20T09:00:00.000Z',
    },
  ],
  traslados: [
    {
      id: 'tr1',
      transportistaId: 't1',
      bicicletaId: 'bici-1',
      estacionOrigenId: 'estacion-norte',
      estacionDestinoId: 'estacion-sur',
      recogidaEn: '2026-12-01T09:00:00.000Z',
      fecha: '2026-12-01T10:00:00.000Z',
    },
  ],
};

function httpCon(get: jest.Mock): HttpService {
  return { get } as unknown as HttpService;
}

describe('RepositorioActividadJsonServer', () => {
  it('pide cada colección filtrada por el transportista y la pasa a dominio', async () => {
    const get = jest.fn((ruta: string) =>
      of({ data: DB[ruta.slice(1) as keyof typeof DB] }),
    );
    const repositorio = new RepositorioActividadJsonServer(httpCon(get));

    const actividad = await repositorio.obtenerDe('t1');

    expect(actividad).toEqual({
      estacionesInscritas: ['estacion-norte'],
      bicisEnTransito: [
        {
          bicicletaId: 'bici-9',
          estacionOrigenId: 'estacion-norte',
          recogidaEn: new Date('2026-12-20T09:00:00.000Z'),
        },
      ],
      traslados: [
        {
          bicicletaId: 'bici-1',
          estacionOrigenId: 'estacion-norte',
          estacionDestinoId: 'estacion-sur',
          fecha: new Date('2026-12-01T10:00:00.000Z'),
        },
      ],
    });
    ['/inscripciones', '/bicisEnTransito', '/traslados'].forEach((ruta) =>
      expect(get).toHaveBeenCalledWith(ruta, {
        params: { transportistaId: 't1' },
      }),
    );
  });

  it('si json-server no responde, lanza ActividadNoDisponibleError', async () => {
    const caida = new Error('connect ECONNREFUSED');
    const repositorio = new RepositorioActividadJsonServer(
      httpCon(jest.fn(() => throwError(() => caida))),
    );

    const promesa = repositorio.obtenerDe('t1');

    await expect(promesa).rejects.toBeInstanceOf(ActividadNoDisponibleError);
    await expect(promesa).rejects.toHaveProperty('cause', caida);
  });

  it('si la respuesta no es una lista, lanza ActividadNoDisponibleError', async () => {
    const repositorio = new RepositorioActividadJsonServer(
      httpCon(jest.fn(() => of({ data: { error: 'x' } }))),
    );

    await expect(repositorio.obtenerDe('t1')).rejects.toThrow(
      'No se ha podido leer la actividad del transportista',
    );
  });

  it('aTraslado convierte la fecha ISO en Date', () => {
    expect(aTraslado(DB.traslados[0]).fecha).toEqual(
      new Date('2026-12-01T10:00:00.000Z'),
    );
  });
});
