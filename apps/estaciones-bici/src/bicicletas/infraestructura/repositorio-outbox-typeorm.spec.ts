import { Repository } from 'typeorm';
import { MensajeOutboxEntity } from '@app/persistencia';
import { BicicletaDadaDeAltaEvent } from '../dominio/eventos/bicicleta-dada-de-alta.event';
import { RepositorioOutboxTypeorm } from './repositorio-outbox-typeorm';

describe('RepositorioOutboxTypeorm', () => {
  it('mapea y guarda eventos con el repositorio de la transacción', async () => {
    const manager = {
      query: jest.fn().mockResolvedValue([{ ultimaSecuencia: '0' }]),
    };
    const tabla = {
      manager,
      save: jest.fn().mockResolvedValue(undefined),
    };
    const repositorio = new RepositorioOutboxTypeorm(
      tabla as unknown as Repository<MensajeOutboxEntity>,
    );
    const evento = new BicicletaDadaDeAltaEvent(
      'e97a68ec-95ae-4a81-83e4-d390dcae33db',
      '9c362cc8-f4e2-459b-9da2-8e585aa86f34',
      new Date('2026-12-20T12:00:00.000Z'),
    );

    await repositorio.guardarEventos([evento]);

    expect(tabla.save).toHaveBeenCalledTimes(1);
    expect(tabla.save).toHaveBeenCalledWith([
      expect.objectContaining({
        tipo: 'BicicletaDadaDeAlta',
        clave: evento.bicicletaId,
        secuencia: '1',
        topic: 'estaciones-bici.eventos',
        publicadoEn: null,
      }),
    ]);
    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('MAX("secuencia")'),
      [evento.bicicletaId],
    );
  });

  it('asigna secuencias consecutivas a varios eventos del mismo agregado', async () => {
    const tabla = {
      manager: {
        query: jest.fn().mockResolvedValue([{ ultimaSecuencia: '7' }]),
      },
      save: jest.fn().mockResolvedValue(undefined),
    };
    const repositorio = new RepositorioOutboxTypeorm(
      tabla as unknown as Repository<MensajeOutboxEntity>,
    );
    const ocurridoEn = new Date('2026-12-20T12:00:00.000Z');

    await repositorio.guardarEventos([
      new BicicletaDadaDeAltaEvent('bici-1', 'gestor-1', ocurridoEn),
      new BicicletaDadaDeAltaEvent('bici-1', 'gestor-1', ocurridoEn),
    ]);

    expect(tabla.save).toHaveBeenCalledWith([
      expect.objectContaining({ clave: 'bici-1', secuencia: '8' }),
      expect.objectContaining({ clave: 'bici-1', secuencia: '9' }),
    ]);
  });

  it('mantiene secuencias independientes para cada agregado en eventos intercalados', async () => {
    const manager = {
      query: jest
        .fn()
        .mockResolvedValueOnce([{ ultimaSecuencia: '4' }])
        .mockResolvedValueOnce([{ ultimaSecuencia: '0' }]),
    };
    const tabla = {
      manager,
      save: jest.fn().mockResolvedValue(undefined),
    };
    const repositorio = new RepositorioOutboxTypeorm(
      tabla as unknown as Repository<MensajeOutboxEntity>,
    );
    const ocurridoEn = new Date('2026-12-20T12:00:00.000Z');

    await repositorio.guardarEventos([
      new BicicletaDadaDeAltaEvent('bici-a', 'gestor-1', ocurridoEn),
      new BicicletaDadaDeAltaEvent('bici-b', 'gestor-1', ocurridoEn),
      new BicicletaDadaDeAltaEvent('bici-a', 'gestor-1', ocurridoEn),
      new BicicletaDadaDeAltaEvent('bici-b', 'gestor-1', ocurridoEn),
    ]);

    expect(manager.query).toHaveBeenCalledTimes(2);
    expect(tabla.save).toHaveBeenCalledWith([
      expect.objectContaining({ clave: 'bici-a', secuencia: '5' }),
      expect.objectContaining({ clave: 'bici-b', secuencia: '1' }),
      expect.objectContaining({ clave: 'bici-a', secuencia: '6' }),
      expect.objectContaining({ clave: 'bici-b', secuencia: '2' }),
    ]);
  });

  it('no ejecuta una escritura si no hay eventos', async () => {
    const tabla = {
      manager: { query: jest.fn() },
      save: jest.fn().mockResolvedValue(undefined),
    };
    const repositorio = new RepositorioOutboxTypeorm(
      tabla as unknown as Repository<MensajeOutboxEntity>,
    );

    await repositorio.guardarEventos([]);

    expect(tabla.save).not.toHaveBeenCalled();
    expect(tabla.manager.query).not.toHaveBeenCalled();
  });
});
