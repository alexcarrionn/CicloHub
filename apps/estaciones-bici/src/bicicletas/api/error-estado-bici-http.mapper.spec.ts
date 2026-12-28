import { HttpStatus } from '@nestjs/common';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import { BicicletaDadaDeBajaError } from '../dominio/errores/bicicleta-dada-de-baja.error';
import { BicicletaEnUsoError } from '../dominio/errores/bicicleta-en-uso.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { BicicletaYaDisponibleError } from '../dominio/errores/bicicleta-ya-disponible.error';
import { MotivoBajaNoValidoError } from '../dominio/errores/motivo-baja-no-valido.error';
import { ErrorEstadoBiciHttpMapper } from './error-estado-bici-http.mapper';

describe('ErrorEstadoBiciHttpMapper (E3-111)', () => {
  it.each([
    {
      error: MotivoBajaNoValidoError.create(),
      estado: HttpStatus.BAD_REQUEST,
      codigo: 'MOTIVO_NO_VALIDO',
    },
    {
      error: BicicletaEnUsoError.create(),
      estado: HttpStatus.CONFLICT,
      codigo: 'BICICLETA_EN_USO',
    },
    {
      error: BicicletaDadaDeBajaError.create(),
      estado: HttpStatus.CONFLICT,
      codigo: 'BICICLETA_DADA_DE_BAJA',
    },
    {
      error: BicicletaYaDisponibleError.create(),
      estado: HttpStatus.CONFLICT,
      codigo: 'BICICLETA_YA_DISPONIBLE',
    },
    {
      error: BicicletaNoAncladaError.create(),
      estado: HttpStatus.CONFLICT,
      codigo: 'BICICLETA_NO_ANCLADA',
    },
    {
      error: BicicletaNoEncontradaError.create(),
      estado: HttpStatus.NOT_FOUND,
      codigo: 'BICICLETA_NO_ENCONTRADA',
    },
  ])('traduce $codigo a un $estado', ({ error, estado, codigo }) => {
    const excepcion = ErrorEstadoBiciHttpMapper.aHttp(error);

    expect(excepcion.getStatus()).toBe(estado);
    expect(excepcion.getResponse()).toEqual({
      codigo,
      mensaje: error.errorMessage,
    });
  });
});
