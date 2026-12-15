import { BadRequestException } from '@nestjs/common';
import { IsInt, IsNotEmpty, IsString } from 'class-validator';
import { crearValidationPipe } from './error-validacion';

class PeticionDePrueba {
  @IsString()
  @IsNotEmpty()
  nombre!: string;

  @IsInt()
  edad!: number;
}

/** Valida un cuerpo y devuelve la respuesta de error, o `null` si es válido. */
async function validar(cuerpo: object): Promise<unknown> {
  try {
    await crearValidationPipe().transform(cuerpo, {
      type: 'body',
      metatype: PeticionDePrueba,
    });
    return null;
  } catch (error) {
    return (error as BadRequestException).getResponse();
  }
}

describe('crearValidationPipe', () => {
  it('deja pasar una petición válida', async () => {
    expect(await validar({ nombre: 'Ana', edad: 30 })).toBeNull();
  });

  it.each([
    ['falta', { edad: 30 }, 'nombre', 'CAMPO_OBLIGATORIO'],
    ['está vacío', { nombre: '', edad: 30 }, 'nombre', 'CAMPO_OBLIGATORIO'],
    ['no es texto', { nombre: 7, edad: 30 }, 'nombre', 'TIPO_NO_VALIDO'],
    [
      'no está previsto',
      { nombre: 'Ana', edad: 30, rol: 'ADMIN' },
      'rol',
      'CAMPO_NO_PERMITIDO',
    ],
    [
      'incumple otra regla',
      { nombre: 'Ana', edad: 'x' },
      'edad',
      'VALOR_NO_VALIDO',
    ],
  ])('un campo que %s', async (_caso, cuerpo, campo, codigo) => {
    expect(await validar(cuerpo)).toEqual({
      codigo: 'VALIDACION',
      mensaje: 'La petición tiene campos no válidos',
      errores: [{ campo, codigo }],
    });
  });

  it('informa de todos los campos que fallan', async () => {
    expect(await validar({})).toMatchObject({
      errores: [{ campo: 'nombre' }, { campo: 'edad' }],
    });
  });
});
