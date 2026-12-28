import { UniqueEntityID } from '@app/shared';
import { Alquiler } from './alquiler';
import { PeriodoUso } from './periodo-uso';
import { UsoAlquileres } from './uso-alquileres';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const USUARIO_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const PERIODO: PeriodoUso = {
  desde: new Date('2026-12-21T23:00:00.000Z'),
  hasta: new Date('2026-12-28T23:00:00.000Z'),
};

function alquilerFinalizado(inicio: string, minutos: number): Alquiler {
  const fechaInicio = new Date(inicio);
  return Alquiler.reconstruir(
    {
      bicicletaId: BICICLETA_ID,
      usuarioId: USUARIO_ID,
      gestorId: GESTOR_ID,
      inicio: fechaInicio,
      fin: new Date(fechaInicio.getTime() + minutos * 60_000),
      estacionFinId: null,
      minutosExtra: 0,
    },
    UniqueEntityID.create(),
  );
}

describe('UsoAlquileres (rangos y límites)', () => {
  it('suma duraciones finalizadas según el día de inicio del alquiler', () => {
    const alquileres = [
      alquilerFinalizado('2026-12-22T10:00:00.000Z', 30),
      alquilerFinalizado('2026-12-22T11:00:00.000Z', 30),
      alquilerFinalizado('2026-12-21T22:59:59.999Z', 90),
    ];
    const dia = {
      desde: new Date('2026-12-21T23:00:00.000Z'),
      hasta: new Date('2026-12-22T23:00:00.000Z'),
    };

    expect(UsoAlquileres.milisegundosConsumidos(alquileres, dia)).toBe(
      60 * 60_000,
    );
  });

  it('incluye el inicio del periodo y excluye su extremo final', () => {
    const alquileres = [
      alquilerFinalizado('2026-12-21T23:00:00.000Z', 10),
      alquilerFinalizado('2026-12-28T23:00:00.000Z', 15),
    ];

    expect(UsoAlquileres.milisegundosConsumidos(alquileres, PERIODO)).toBe(
      10 * 60_000,
    );
  });

  it('no suma alquileres en curso', () => {
    const alquiler = Alquiler.iniciar({
      bicicletaId: BICICLETA_ID,
      usuarioId: USUARIO_ID,
      gestorId: GESTOR_ID,
      inicio: new Date('2026-12-22T10:00:00.000Z'),
    }).value as Alquiler;

    expect(UsoAlquileres.milisegundosConsumidos([alquiler], PERIODO)).toBe(0);
  });

  it.each([
    [59, 60, false],
    [60, 60, true],
    [61, 60, true],
    [180, 0, true],
    [180, null, false],
  ])(
    'con %s minutos y límite %s, ¿se alcanzó? %s',
    (minutosUsados, limite, alcanzado) => {
      const alquileres = [
        alquilerFinalizado('2026-12-22T10:00:00.000Z', minutosUsados),
      ];

      expect(UsoAlquileres.haAlcanzadoLimite(alquileres, PERIODO, limite)).toBe(
        alcanzado,
      );
    },
  );
});
