import { HttpStatus } from '@nestjs/common';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { EstacionDadaDeBajaError } from '../../estaciones/dominio/errores/estacion-dada-de-baja.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { GestorNecesarioError } from '../dominio/errores/gestor-necesario.error';
import { LimiteBicicletasError } from '../dominio/errores/limite-bicicletas.error';
import { ModeloNoValidoError } from '../dominio/errores/modelo-no-valido.error';
import { ErrorHttpMapper } from './error-http.mapper';

describe('ErrorHttpMapper de bicicletas', () => {
  it.each([
    {
      error: ModeloNoValidoError.create(),
      estado: HttpStatus.BAD_REQUEST,
      codigo: 'MODELO_NO_VALIDO',
    },
    {
      error: EstacionNoEncontradaError.create(),
      estado: HttpStatus.NOT_FOUND,
      codigo: 'ESTACION_NO_ENCONTRADA',
    },
    {
      error: AnclajeNoDisponibleError.create(),
      estado: HttpStatus.CONFLICT,
      codigo: 'ESTACION_SIN_HUECOS',
    },
    {
      error: EstacionDadaDeBajaError.create(),
      estado: HttpStatus.CONFLICT,
      codigo: 'ESTACION_DADA_DE_BAJA',
    },
    {
      error: LimiteBicicletasError.create(),
      estado: HttpStatus.FORBIDDEN,
      codigo: 'LIMITE_BICICLETAS',
    },
    {
      error: GestorNecesarioError.create(),
      estado: HttpStatus.FORBIDDEN,
      codigo: 'GESTOR_NECESARIO',
    },
  ])('traduce $codigo a un $estado', ({ error, estado, codigo }) => {
    const excepcion = ErrorHttpMapper.aHttp(error);

    expect(excepcion.getStatus()).toBe(estado);
    expect(excepcion.getResponse()).toEqual({
      codigo,
      mensaje: error.errorMessage,
    });
  });
});
