import { HttpException, HttpStatus } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { UsuarioAutenticado } from '@app/contratos';
import { left, right, UniqueEntityID } from '@app/shared';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { ServicioTraslados } from '../aplicacion/servicio-traslados';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { EstadoBici } from '../dominio/estado-bici';
import { PasoPorEstacion } from '../dominio/paso-por-estacion';
import { TrasladosController } from './traslados.controller';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const BICICLETA_ID = '0d5f6a1e-8c3b-4f27-9a64-7b1e2c3d4f50';
const ESTACION_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';

function usuarioDe(gestorId?: string): UsuarioAutenticado {
  return {
    usuarioId: 'id-de-prueba',
    rol: 'GESTOR',
    gestorId: gestorId ?? null,
  };
}

function biciDePrueba(estado: EstadoBici): Bicicleta {
  return Bicicleta.create(
    {
      codigoBicicleta: 'BICI-3B241101E2BB',
      modelo: 'Urbana 3',
      estado,
      fechaAlta: new Date('2026-12-17T10:00:00Z'),
      gestorId: GESTOR_ID,
      fechaBaja: null,
      motivoBaja: null,
    },
    UniqueEntityID.create(BICICLETA_ID),
  ).value as Bicicleta;
}

/** Código de error que lleva la excepción HTTP. */
function codigoDe(excepcion: unknown): string {
  return ((excepcion as HttpException).getResponse() as { codigo: string })
    .codigo;
}

describe('TrasladosController', () => {
  const recoger = jest.fn();
  const entregar = jest.fn();
  const historial = jest.fn();
  let controlador: TrasladosController;

  beforeEach(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [TrasladosController],
      providers: [
        {
          provide: ServicioTraslados,
          useValue: { recoger, entregar, historial },
        },
        // Lo necesita AutenticacionGuard, que aquí no se ejecuta
        { provide: JwtService, useValue: {} },
      ],
    }).compile();
    controlador = modulo.get(TrasladosController);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('POST :id/recogida', () => {
    it('delega en el servicio con el gestor del token y devuelve la bici', async () => {
      recoger.mockResolvedValue(right(biciDePrueba(EstadoBici.EN_TRANSITO)));

      const dto = await controlador.recoger(
        BICICLETA_ID,
        { estacionId: ESTACION_ID },
        usuarioDe(GESTOR_ID),
      );

      expect(recoger).toHaveBeenCalledTimes(1);
      expect(recoger).toHaveBeenCalledWith({
        gestorId: GESTOR_ID,
        bicicletaId: BICICLETA_ID,
        estacionId: ESTACION_ID,
      });
      expect(dto).toMatchObject({
        id: BICICLETA_ID,
        estado: EstadoBici.EN_TRANSITO,
      });
    });

    it('envía el gestor vacío si el usuario no lo tiene, para que no encuentre la bici', async () => {
      recoger.mockResolvedValue(left(BicicletaNoEncontradaError.create()));

      const excepcion = await controlador
        .recoger(BICICLETA_ID, { estacionId: ESTACION_ID }, usuarioDe())
        .catch((lanzada: unknown) => lanzada);

      expect(recoger).toHaveBeenCalledWith({
        gestorId: '',
        bicicletaId: BICICLETA_ID,
        estacionId: ESTACION_ID,
      });
      expect(excepcion).toBeInstanceOf(HttpException);
      expect((excepcion as HttpException).getStatus()).toBe(
        HttpStatus.NOT_FOUND,
      );
    });

    it('traduce el error del servicio a HTTP', async () => {
      recoger.mockResolvedValue(left(BicicletaNoDisponibleError.create()));

      const excepcion = await controlador
        .recoger(
          BICICLETA_ID,
          { estacionId: ESTACION_ID },
          usuarioDe(GESTOR_ID),
        )
        .catch((lanzada: unknown) => lanzada);

      expect(codigoDe(excepcion)).toBe('BICICLETA_NO_DISPONIBLE');
    });
  });

  describe('POST :id/entrega', () => {
    it('delega con la estación de destino y el gestor del token', async () => {
      entregar.mockResolvedValue(right(biciDePrueba(EstadoBici.DISPONIBLE)));

      const dto = await controlador.entregar(
        BICICLETA_ID,
        { estacionId: ESTACION_ID },
        usuarioDe(GESTOR_ID),
      );

      expect(entregar).toHaveBeenCalledTimes(1);
      expect(entregar).toHaveBeenCalledWith({
        gestorId: GESTOR_ID,
        bicicletaId: BICICLETA_ID,
        estacionId: ESTACION_ID,
        usuarioId: usuarioDe(GESTOR_ID).usuarioId,
      });
      expect(dto).toMatchObject({ estado: EstadoBici.DISPONIBLE });
    });

    it('traduce el error del servicio a HTTP', async () => {
      entregar.mockResolvedValue(left(EstacionNoEncontradaError.create()));

      const excepcion = await controlador
        .entregar(
          BICICLETA_ID,
          { estacionId: ESTACION_ID },
          usuarioDe(GESTOR_ID),
        )
        .catch((lanzada: unknown) => lanzada);

      expect(codigoDe(excepcion)).toBe('ESTACION_NO_ENCONTRADA');
    });
  });

  describe('GET :id/historial', () => {
    it('delega con el gestor del token y devuelve cada paso', async () => {
      const llegadaEn = new Date('2026-12-18T09:30:00Z');
      const paso = PasoPorEstacion.registrar({
        bicicletaId: BICICLETA_ID,
        gestorId: GESTOR_ID,
        estacionId: ESTACION_ID,
        llegadaEn,
      });
      historial.mockResolvedValue(right([paso]));

      const pasos = await controlador.historial(
        BICICLETA_ID,
        usuarioDe(GESTOR_ID),
      );

      expect(historial).toHaveBeenCalledTimes(1);
      expect(historial).toHaveBeenCalledWith({
        gestorId: GESTOR_ID,
        bicicletaId: BICICLETA_ID,
      });
      expect(pasos).toEqual([{ estacionId: ESTACION_ID, llegadaEn }]);
    });

    it('traduce el error del servicio a HTTP', async () => {
      historial.mockResolvedValue(left(BicicletaNoEncontradaError.create()));

      const excepcion = await controlador
        .historial(BICICLETA_ID, usuarioDe(GESTOR_ID))
        .catch((lanzada: unknown) => lanzada);

      expect(codigoDe(excepcion)).toBe('BICICLETA_NO_ENCONTRADA');
    });
  });
});
