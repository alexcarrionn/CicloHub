import type { HttpService } from '@nestjs/axios';
import { ServiceUnavailableException } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { crearJsonServerSimulado } from '../../../test/json-server-simulado';
import { RepositorioInscripcionesJsonServer } from './repositorio-inscripciones-json-server';

describe('RepositorioInscripcionesJsonServer', () => {
  let jsonServer: ReturnType<typeof crearJsonServerSimulado>;
  let repositorio: RepositorioInscripcionesJsonServer;

  beforeEach(() => {
    jsonServer = crearJsonServerSimulado();
    repositorio = new RepositorioInscripcionesJsonServer(
      jsonServer as unknown as HttpService,
    );
  });

  it('guarda la inscripción con un id que no se puede repetir', async () => {
    await repositorio.inscribir('t1', 'e1');

    expect(jsonServer.inscripciones).toEqual([
      { id: 't1_e1', transportistaId: 't1', estacionId: 'e1' },
    ]);
  });

  it('con varias inscripciones iguales a la vez, guarda una y ninguna falla', async () => {
    await Promise.all(
      Array.from({ length: 5 }, () => repositorio.inscribir('t1', 'e1')),
    );

    expect(jsonServer.inscripciones).toHaveLength(1);
  });

  it('si no se puede guardar y no estaba inscrito, da 503', async () => {
    const soloLectura = new RepositorioInscripcionesJsonServer({
      get: () => of({ data: [] }),
      post: () => throwError(() => new Error('no se puede escribir')),
    } as unknown as HttpService);

    await expect(soloLectura.inscribir('t1', 'e1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('devuelve solo las estaciones del transportista', async () => {
    await repositorio.inscribir('t1', 'e1');
    await repositorio.inscribir('t1', 'e2');
    await repositorio.inscribir('t2', 'e3');

    await expect(repositorio.estacionesDe('t1')).resolves.toEqual(['e1', 'e2']);
  });

  it('borra solo esa inscripción, aunque tenga otro formato de id', async () => {
    await repositorio.inscribir('t1', 'e2');
    await repositorio.inscribir('t2', 'e1');
    jsonServer.inscripciones.push({
      id: 'a/b',
      transportistaId: 't1',
      estacionId: 'e1',
    });

    await repositorio.desinscribir('t1', 'e1');

    expect(jsonServer.inscripciones.map(({ id }) => id)).toEqual([
      't1_e2',
      't2_e1',
    ]);
  });

  it('si no estaba inscrito, no borra nada', async () => {
    await repositorio.inscribir('t1', 'e1');

    await repositorio.desinscribir('t1', 'e2');

    expect(jsonServer.inscripciones).toHaveLength(1);
  });

  it('si json-server no responde, da 503', async () => {
    const caido = new RepositorioInscripcionesJsonServer({
      get: () => throwError(() => new Error('sin conexión')),
    } as unknown as HttpService);

    await expect(caido.estacionesDe('t1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
