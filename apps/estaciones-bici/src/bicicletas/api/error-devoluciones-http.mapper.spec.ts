import { HttpStatus } from '@nestjs/common';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { EstacionDadaDeBajaError } from '../../estaciones/dominio/errores/estacion-dada-de-baja.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { ErrorOcupacion } from '../aplicacion/servicio-devoluciones';
import { BicicletaNoAlquiladaError } from '../dominio/errores/bicicleta-no-alquilada.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { DevolucionAnuladaError } from '../dominio/errores/devolucion-anulada.error';
import { ErrorDevolucionesHttpMapper } from './error-devoluciones-http.mapper';

describe('ErrorDevolucionesHttpMapper (E3-72)', () => {
  it.each<[string, ErrorOcupacion, HttpStatus, string]>([
    [
      'estación llena',
      AnclajeNoDisponibleError.create(),
      HttpStatus.CONFLICT,
      'ESTACION_LLENA',
    ],
    [
      'bici no alquilada',
      BicicletaNoAlquiladaError.create(),
      HttpStatus.CONFLICT,
      'BICICLETA_NO_ALQUILADA',
    ],
    [
      'intento anulado',
      DevolucionAnuladaError.create(),
      HttpStatus.CONFLICT,
      'DEVOLUCION_ANULADA',
    ],
    [
      'estación de baja',
      EstacionDadaDeBajaError.create(),
      HttpStatus.CONFLICT,
      'ESTACION_DADA_DE_BAJA',
    ],
    [
      'estación no encontrada',
      EstacionNoEncontradaError.create(),
      HttpStatus.NOT_FOUND,
      'ESTACION_NO_ENCONTRADA',
    ],
    [
      'bici no encontrada',
      BicicletaNoEncontradaError.create(),
      HttpStatus.NOT_FOUND,
      'BICICLETA_NO_ENCONTRADA',
    ],
  ])('%s → %s %s', (_, error, estado, codigo) => {
    const excepcion = ErrorDevolucionesHttpMapper.aHttp(error);

    expect(excepcion.getStatus()).toBe(estado);
    expect(excepcion.getResponse()).toMatchObject({ codigo });
  });

  it('usa el mensaje exacto del criterio cuando la estación está llena', () => {
    expect(
      ErrorDevolucionesHttpMapper.aHttp(
        AnclajeNoDisponibleError.create(),
      ).getResponse(),
    ).toEqual({ codigo: 'ESTACION_LLENA', mensaje: 'La estación está llena' });
  });
});
