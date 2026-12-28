import { HttpStatus } from '@nestjs/common';
import { EstacionesNoDisponiblesError } from '../aplicacion/errores/estaciones-no-disponibles.error';
import { ErrorDevolver } from '../aplicacion/servicio-devoluciones';
import { AlquilerActivoNoEncontradoError } from '../dominio/errores/alquiler-activo-no-encontrado.error';
import { AlquilerYaFinalizadoError } from '../dominio/errores/alquiler-ya-finalizado.error';
import { BicicletaNoDevolvibleError } from '../dominio/errores/bicicleta-no-devolvible.error';
import { DatosDevolucionNoValidosError } from '../dominio/errores/datos-devolucion-no-validos.error';
import { EstacionDadaDeBajaError } from '../dominio/errores/estacion-dada-de-baja.error';
import { EstacionLlenaError } from '../dominio/errores/estacion-llena.error';
import { EstacionNoEncontradaError } from '../dominio/errores/estacion-no-encontrada.error';
import { ErrorDevolucionHttpMapper } from './error-devolucion-http.mapper';

describe('ErrorDevolucionHttpMapper (E3-72)', () => {
  it.each<[ErrorDevolver, HttpStatus, string, string]>([
    [
      AlquilerActivoNoEncontradoError.create(),
      HttpStatus.NOT_FOUND,
      'ALQUILER_ACTIVO_NO_ENCONTRADO',
      'No tienes ningún alquiler activo',
    ],
    [
      AlquilerYaFinalizadoError.create(),
      HttpStatus.NOT_FOUND,
      'ALQUILER_ACTIVO_NO_ENCONTRADO',
      'No tienes ningún alquiler activo',
    ],
    [
      EstacionLlenaError.create(),
      HttpStatus.CONFLICT,
      'ESTACION_LLENA',
      'La estación está llena',
    ],
    [
      EstacionDadaDeBajaError.create(),
      HttpStatus.CONFLICT,
      'ESTACION_DADA_DE_BAJA',
      'La estación está dada de baja',
    ],
    [
      BicicletaNoDevolvibleError.create(),
      HttpStatus.CONFLICT,
      'BICICLETA_NO_DEVOLVIBLE',
      'La bicicleta no se puede devolver',
    ],
    [
      DatosDevolucionNoValidosError.create(),
      HttpStatus.BAD_REQUEST,
      'DATOS_DEVOLUCION_NO_VALIDOS',
      'Los datos de la devolución no son válidos',
    ],
    [
      EstacionesNoDisponiblesError.create(),
      HttpStatus.SERVICE_UNAVAILABLE,
      'ESTACIONES_NO_DISPONIBLES',
      'No se ha podido contactar con el servicio de estaciones',
    ],
    [
      EstacionNoEncontradaError.create(),
      HttpStatus.NOT_FOUND,
      'ESTACION_NO_ENCONTRADA',
      'No existe la estación',
    ],
  ])('%p → %s %s', (error, estado, codigo, mensaje) => {
    const excepcion = ErrorDevolucionHttpMapper.aHttp(error);

    expect(excepcion.getStatus()).toBe(estado);
    expect(excepcion.getResponse()).toEqual({ codigo, mensaje });
  });
});
