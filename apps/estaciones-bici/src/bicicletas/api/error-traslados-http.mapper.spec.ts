import { HttpStatus } from '@nestjs/common';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { BicicletaEnOtraEstacionError } from '../../estaciones/dominio/errores/bicicleta-en-otra-estacion.error';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import { EstacionDadaDeBajaError } from '../../estaciones/dominio/errores/estacion-dada-de-baja.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { ErrorTraslado } from '../aplicacion/servicio-traslados';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { BicicletaNoEnTransitoError } from '../dominio/errores/bicicleta-no-en-transito.error';
import { ErrorTrasladosHttpMapper } from './error-traslados-http.mapper';

describe('ErrorTrasladosHttpMapper', () => {
  it.each<[string, ErrorTraslado, HttpStatus, string]>([
    [
      'bici que no existe',
      BicicletaNoEncontradaError.create(),
      HttpStatus.NOT_FOUND,
      'BICICLETA_NO_ENCONTRADA',
    ],
    [
      'bici no disponible',
      BicicletaNoDisponibleError.create(),
      HttpStatus.CONFLICT,
      'BICICLETA_NO_DISPONIBLE',
    ],
    [
      'bici no en tránsito',
      BicicletaNoEnTransitoError.create(),
      HttpStatus.CONFLICT,
      'BICICLETA_NO_EN_TRANSITO',
    ],
    [
      'bici anclada en otra estación',
      BicicletaEnOtraEstacionError.create(),
      HttpStatus.CONFLICT,
      'BICICLETA_EN_OTRA_ESTACION',
    ],
    [
      'bici sin anclar',
      BicicletaNoAncladaError.create(),
      HttpStatus.CONFLICT,
      'BICICLETA_NO_ANCLADA',
    ],
    [
      'estación que no existe',
      EstacionNoEncontradaError.create(),
      HttpStatus.NOT_FOUND,
      'ESTACION_NO_ENCONTRADA',
    ],
    [
      'estación dada de baja',
      EstacionDadaDeBajaError.create(),
      HttpStatus.CONFLICT,
      'ESTACION_DADA_DE_BAJA',
    ],
  ])('%s → %s con su código y mensaje', (_, error, estado, codigo) => {
    const excepcion = ErrorTrasladosHttpMapper.aHttp(error);

    expect(excepcion.getStatus()).toBe(estado);
    expect(excepcion.getResponse()).toEqual({
      codigo,
      mensaje: error.errorMessage,
    });
  });

  it('estación sin huecos → 409 ESTACION_LLENA con el mensaje del criterio', () => {
    const excepcion = ErrorTrasladosHttpMapper.aHttp(
      AnclajeNoDisponibleError.create(),
    );

    expect(excepcion.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(excepcion.getResponse()).toEqual({
      codigo: 'ESTACION_LLENA',
      mensaje: 'La estación está llena',
    });
  });
});
