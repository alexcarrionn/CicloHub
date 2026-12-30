import { HttpStatus } from '@nestjs/common';
import { AlquilerActivoError } from '../dominio/errores/alquiler-activo.error';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { DatosAlquilerNoValidosError } from '../dominio/errores/datos-alquiler-no-validos.error';
import { LimiteUsoDiarioSuperadoError } from '../dominio/errores/limite-uso-diario-superado.error';
import { LimiteUsoSemanalSuperadoError } from '../dominio/errores/limite-uso-semanal-superado.error';
import { ErrorAlquilerHttpMapper } from './error-alquiler-http.mapper';

describe('ErrorAlquilerHttpMapper', () => {
  it('traduce bicicleta inexistente o ajena a 404', () => {
    const respuesta = ErrorAlquilerHttpMapper.aHttp(
      BicicletaNoEncontradaError.create(),
    );

    expect(respuesta.getStatus()).toBe(HttpStatus.NOT_FOUND);
    expect(respuesta.getResponse()).toEqual({
      codigo: 'BICICLETA_NO_ENCONTRADA',
      mensaje: 'No existe la bicicleta',
    });
  });

  it('traduce bici no disponible al 409 literal de Jira', () => {
    const respuesta = ErrorAlquilerHttpMapper.aHttp(
      BicicletaNoDisponibleError.create(),
    );

    expect(respuesta.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(respuesta.getResponse()).toEqual({
      codigo: 'BICICLETA_NO_DISPONIBLE',
      mensaje: 'La bicicleta no está disponible',
    });
  });

  it('traduce otro alquiler activo al 409 literal de Jira', () => {
    const respuesta = ErrorAlquilerHttpMapper.aHttp(
      AlquilerActivoError.create(),
    );

    expect(respuesta.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(respuesta.getResponse()).toEqual({
      codigo: 'ALQUILER_ACTIVO',
      mensaje: 'Ya tienes un alquiler activo',
    });
  });

  it.each([
    [
      LimiteUsoDiarioSuperadoError.create(),
      'LIMITE_USO_DIARIO',
      'Has alcanzado tu límite de uso diario',
    ],
    [
      LimiteUsoSemanalSuperadoError.create(),
      'LIMITE_USO_SEMANAL',
      'Has alcanzado tu límite de uso semanal',
    ],
  ])(
    'traduce los límites al 409 con clave traducible',
    (error, codigo, mensaje) => {
      const respuesta = ErrorAlquilerHttpMapper.aHttp(error);

      expect(respuesta.getStatus()).toBe(HttpStatus.CONFLICT);
      expect(respuesta.getResponse()).toEqual({ codigo, mensaje });
    },
  );

  it('traduce datos de dominio no válidos a 400', () => {
    const respuesta = ErrorAlquilerHttpMapper.aHttp(
      DatosAlquilerNoValidosError.create(),
    );

    expect(respuesta.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(respuesta.getResponse()).toEqual({
      codigo: 'DATOS_ALQUILER_NO_VALIDOS',
      mensaje: 'Los datos del alquiler no son válidos',
    });
  });
});
