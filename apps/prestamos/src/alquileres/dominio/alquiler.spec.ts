import { UniqueEntityID } from '@app/shared';
import { Alquiler } from './alquiler';
import { DatosAlquilerNoValidosError } from './errores/datos-alquiler-no-validos.error';
import { BicicletaAlquiladaEvent } from './eventos/bicicleta-alquilada.event';

const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const USUARIO_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const INICIO = new Date('2026-12-22T11:05:00.000Z');

describe('Alquiler (caminos básicos y valores de creación)', () => {
  it('inicia un alquiler abierto y registra BicicletaAlquiladaEvent', () => {
    const resultado = Alquiler.iniciar({
      bicicletaId: BICICLETA_ID,
      usuarioId: USUARIO_ID,
      gestorId: GESTOR_ID,
      inicio: INICIO,
    });

    expect(resultado.isRight()).toBe(true);
    const alquiler = resultado.value as Alquiler;
    expect(alquiler).toMatchObject({
      bicicletaId: BICICLETA_ID,
      usuarioId: USUARIO_ID,
      gestorId: GESTOR_ID,
      fin: null,
    });
    expect(alquiler.inicio).toEqual(INICIO);
    expect(alquiler.id.value).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(alquiler.pullDomainEvents()).toEqual([
      new BicicletaAlquiladaEvent(
        alquiler.id.value,
        BICICLETA_ID,
        USUARIO_ID,
        GESTOR_ID,
        INICIO,
      ),
    ]);
  });

  it.each([
    ['bicicletaId', { bicicletaId: '   ' }],
    ['usuarioId', { usuarioId: '' }],
    ['gestorId', { gestorId: ' ' }],
    ['inicio', { inicio: new Date(Number.NaN) }],
  ])('rechaza datos no válidos en %s', (_campo, cambios) => {
    const resultado = Alquiler.iniciar({
      bicicletaId: BICICLETA_ID,
      usuarioId: USUARIO_ID,
      gestorId: GESTOR_ID,
      inicio: INICIO,
      ...cambios,
    });

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(DatosAlquilerNoValidosError);
  });

  it('reconstruye un alquiler persistido sin volver a generar su evento', () => {
    const id = UniqueEntityID.create();
    const fin = new Date('2026-12-22T12:05:00.000Z');
    const alquiler = Alquiler.reconstruir(
      {
        bicicletaId: BICICLETA_ID,
        usuarioId: USUARIO_ID,
        gestorId: GESTOR_ID,
        inicio: INICIO,
        fin,
        estacionFinId: null,
        minutosExtra: 0,
      },
      id,
    );

    expect(alquiler.id.equals(id)).toBe(true);
    expect(alquiler.duracionMilisegundos).toBe(60 * 60_000);
    expect(alquiler.pullDomainEvents()).toEqual([]);
  });

  it('no cuenta la duración de un alquiler en curso como consumo finalizado', () => {
    const alquiler = Alquiler.iniciar({
      bicicletaId: BICICLETA_ID,
      usuarioId: USUARIO_ID,
      gestorId: GESTOR_ID,
      inicio: INICIO,
    }).value as Alquiler;

    expect(alquiler.duracionMilisegundos).toBeNull();
  });
});
