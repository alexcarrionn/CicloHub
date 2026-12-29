import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { OcuparAnclajeRequestDto } from './ocupar-anclaje.dto';
import { RecogerBicicletaRequestDto } from './recoger-bici.dto';

const UUID_V4 = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
// Un UUID válido pero de la versión 1: @IsUUID('4') lo tiene que rechazar.
const UUID_V1 = 'a8098c1a-f86e-11da-bd1a-00112444be1e';

async function camposConError<T extends object>(
  clase: new () => T,
  datos: object,
): Promise<string[]> {
  const errores = await validate(plainToInstance(clase, datos));
  return errores.map((error) => error.property).sort();
}

// Caja negra: particiones de equivalencia de cada campo.
describe('RecogerBicicletaRequestDto (E3-91)', () => {
  it('acepta un UUID v4', async () => {
    await expect(
      camposConError(RecogerBicicletaRequestDto, { estacionId: UUID_V4 }),
    ).resolves.toEqual([]);
  });

  it.each([
    ['sin estación', {}],
    ['vacía', { estacionId: '' }],
    ['que no es un UUID', { estacionId: 'estacion-1' }],
    ['UUID de otra versión', { estacionId: UUID_V1 }],
    ['de otro tipo', { estacionId: 42 }],
  ])('rechaza una estación %s', async (_caso, datos) => {
    await expect(
      camposConError(RecogerBicicletaRequestDto, datos),
    ).resolves.toEqual(['estacionId']);
  });
});

describe('OcuparAnclajeRequestDto (E3-72)', () => {
  const VALIDA = {
    intentoId: UUID_V4,
    alquilerId: UUID_V4,
    bicicletaId: UUID_V4,
    estacionId: UUID_V4,
    averiada: false,
  };

  it('acepta una petición completa', async () => {
    await expect(
      camposConError(OcuparAnclajeRequestDto, VALIDA),
    ).resolves.toEqual([]);
  });

  it.each(['intentoId', 'alquilerId', 'bicicletaId', 'estacionId'])(
    'rechaza %s si no es un UUID v4',
    async (campo) => {
      await expect(
        camposConError(OcuparAnclajeRequestDto, {
          ...VALIDA,
          [campo]: UUID_V1,
        }),
      ).resolves.toEqual([campo]);
    },
  );

  it.each([
    ['falta', undefined],
    ['es un texto', 'true'],
    ['es un número', 1],
  ])('rechaza averiada si %s', async (_caso, averiada) => {
    await expect(
      camposConError(OcuparAnclajeRequestDto, { ...VALIDA, averiada }),
    ).resolves.toEqual(['averiada']);
  });

  it('marca todos los campos que faltan a la vez', async () => {
    await expect(camposConError(OcuparAnclajeRequestDto, {})).resolves.toEqual([
      'alquilerId',
      'averiada',
      'bicicletaId',
      'estacionId',
      'intentoId',
    ]);
  });
});
