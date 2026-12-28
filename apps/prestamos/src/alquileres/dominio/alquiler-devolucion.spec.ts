import { LONGITUD_MAXIMA_DESCRIPCION_AVERIA } from '@app/contratos';
import { Alquiler, MINUTOS_EXTRA_ESTACION_LLENA } from './alquiler';
import { AlquilerYaFinalizadoError } from './errores/alquiler-ya-finalizado.error';
import { DatosDevolucionNoValidosError } from './errores/datos-devolucion-no-validos.error';
import { AveriaReportadaEvent } from './eventos/averia-reportada.event';
import { BicicletaDevueltaEvent } from './eventos/bicicleta-devuelta.event';

const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const USUARIO_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const ESTACION_ID = '2a7c1e44-9b0d-4f3e-8c21-5d6e7f8a9b0c';
const INICIO = new Date('2026-12-28T10:00:00.000Z');
const FIN = new Date('2026-12-28T10:25:00.000Z');

function alquilerActivo(): Alquiler {
  const alquiler = Alquiler.iniciar({
    bicicletaId: BICICLETA_ID,
    usuarioId: USUARIO_ID,
    gestorId: GESTOR_ID,
    inicio: INICIO,
  }).value as Alquiler;
  alquiler.pullDomainEvents();
  return alquiler;
}

describe('Alquiler.devolver (E3-72, caja blanca y valores límite)', () => {
  it('cierra el alquiler en la estación y registra solo BicicletaDevuelta', () => {
    const alquiler = alquilerActivo();

    const resultado = alquiler.devolver({ fin: FIN, estacionId: ESTACION_ID });

    expect(resultado.isRight()).toBe(true);
    expect(alquiler.estaActivo()).toBe(false);
    expect(alquiler.fin).toEqual(FIN);
    expect(alquiler.estacionFinId).toBe(ESTACION_ID);
    expect(alquiler.duracionMilisegundos).toBe(25 * 60_000);
    expect(alquiler.pullDomainEvents()).toEqual([
      new BicicletaDevueltaEvent(
        alquiler.id.value,
        BICICLETA_ID,
        USUARIO_ID,
        GESTOR_ID,
        ESTACION_ID,
        false,
        FIN,
      ),
    ]);
  });

  it('con avería registra BicicletaDevuelta y AveriaReportada con la descripción recortada', () => {
    const alquiler = alquilerActivo();

    alquiler.devolver({
      fin: FIN,
      estacionId: ESTACION_ID,
      descripcionAveria: '  El freno no funciona  ',
    });

    expect(alquiler.pullDomainEvents()).toEqual([
      new BicicletaDevueltaEvent(
        alquiler.id.value,
        BICICLETA_ID,
        USUARIO_ID,
        GESTOR_ID,
        ESTACION_ID,
        true,
        FIN,
      ),
      new AveriaReportadaEvent(
        alquiler.id.value,
        BICICLETA_ID,
        ESTACION_ID,
        USUARIO_ID,
        GESTOR_ID,
        'El freno no funciona',
        FIN,
      ),
    ]);
  });

  it('admite devolver en el mismo instante en que empezó (duración 0)', () => {
    const alquiler = alquilerActivo();

    expect(
      alquiler.devolver({ fin: INICIO, estacionId: ESTACION_ID }).isRight(),
    ).toBe(true);
    expect(alquiler.duracionMilisegundos).toBe(0);
  });

  it.each([
    ['1 carácter', 'x'],
    [
      `${LONGITUD_MAXIMA_DESCRIPCION_AVERIA} caracteres`,
      'x'.repeat(LONGITUD_MAXIMA_DESCRIPCION_AVERIA),
    ],
  ])('acepta una descripción de %s', (_, descripcionAveria) => {
    const resultado = alquilerActivo().devolver({
      fin: FIN,
      estacionId: ESTACION_ID,
      descripcionAveria,
    });

    expect(resultado.isRight()).toBe(true);
  });

  it.each([
    ['sin estación', { estacionId: '  ' }],
    ['con fecha no válida', { fin: new Date(Number.NaN) }],
    ['1 ms antes del inicio', { fin: new Date(INICIO.getTime() - 1) }],
    ['con descripción vacía', { descripcionAveria: '   ' }],
    [
      `con descripción de ${LONGITUD_MAXIMA_DESCRIPCION_AVERIA + 1} caracteres`,
      { descripcionAveria: 'x'.repeat(LONGITUD_MAXIMA_DESCRIPCION_AVERIA + 1) },
    ],
  ])('no devuelve %s y el alquiler sigue abierto', (_, cambios) => {
    const alquiler = alquilerActivo();

    const resultado = alquiler.devolver({
      fin: FIN,
      estacionId: ESTACION_ID,
      ...cambios,
    });

    expect(resultado.value).toBeInstanceOf(DatosDevolucionNoValidosError);
    expect(alquiler.estaActivo()).toBe(true);
    expect(alquiler.pullDomainEvents()).toEqual([]);
  });

  it('no devuelve dos veces el mismo alquiler', () => {
    const alquiler = alquilerActivo();
    alquiler.devolver({ fin: FIN, estacionId: ESTACION_ID });
    alquiler.pullDomainEvents();

    const resultado = alquiler.devolver({ fin: FIN, estacionId: ESTACION_ID });

    expect(resultado.value).toBeInstanceOf(AlquilerYaFinalizadoError);
    expect(alquiler.pullDomainEvents()).toEqual([]);
  });
});

describe('Alquiler.concederTiempoExtraPorEstacionLlena (E3-72)', () => {
  it('da 2 horas extra la primera vez', () => {
    const alquiler = alquilerActivo();

    const resultado = alquiler.concederTiempoExtraPorEstacionLlena();

    expect(resultado.value).toBe(true);
    expect(alquiler.minutosExtra).toBe(MINUTOS_EXTRA_ESTACION_LLENA);
    expect(alquiler.estaActivo()).toBe(true);
  });

  it('no las acumula si vuelve a encontrar una estación llena', () => {
    const alquiler = alquilerActivo();
    alquiler.concederTiempoExtraPorEstacionLlena();

    const resultado = alquiler.concederTiempoExtraPorEstacionLlena();

    expect(resultado.value).toBe(false);
    expect(alquiler.minutosExtra).toBe(MINUTOS_EXTRA_ESTACION_LLENA);
  });

  it('no da tiempo extra a un alquiler ya devuelto', () => {
    const alquiler = alquilerActivo();
    alquiler.devolver({ fin: FIN, estacionId: ESTACION_ID });

    const resultado = alquiler.concederTiempoExtraPorEstacionLlena();

    expect(resultado.value).toBeInstanceOf(AlquilerYaFinalizadoError);
    expect(alquiler.minutosExtra).toBe(0);
  });
});
