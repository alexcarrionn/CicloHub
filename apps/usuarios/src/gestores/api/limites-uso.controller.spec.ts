import {
  HttpStatus,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  AutenticacionGuard,
  RolesGuard,
  UsuarioAutenticado,
} from '@app/contratos';
import { left, right } from '@app/shared';
import { ServicioLimitesUso } from '../aplicacion/servicio-limites-uso';
import { GestorNoEncontradoError } from '../dominio/errores/gestor-no-encontrado.error';
import { LimitesUsoNoValidosError } from '../dominio/errores/limites-uso-no-validos.error';
import { LimitesUso } from '../dominio/limites-uso';
import { LimitesUsoResponseDto } from './dto/limites-uso-response.dto';
import { LimitesUsoController } from './limites-uso.controller';

const GESTOR_ID = '0b5d8a3e-7c41-4f2a-9e6b-1d2c3b4a5f60';
const USUARIO_GESTOR: UsuarioAutenticado = {
  usuarioId: '11111111-1111-4111-8111-111111111111',
  rol: 'GESTOR',
  gestorId: GESTOR_ID,
};

describe('LimitesUsoController', () => {
  const servicio = {
    consultar: jest.fn(),
    cambiar: jest.fn(),
  };
  let controlador: LimitesUsoController;

  beforeEach(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [LimitesUsoController],
      providers: [{ provide: ServicioLimitesUso, useValue: servicio }],
    })
      .overrideGuard(AutenticacionGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controlador = modulo.get(LimitesUsoController);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('consultar', () => {
    it('delega con usuario.gestorId y devuelve LimitesUsoResponseDto', async () => {
      const limites = LimitesUso.create({
        limiteDiarioMinutos: 120,
        limiteSemanalMinutos: 600,
      }).value as LimitesUso;
      servicio.consultar.mockResolvedValue(right(limites));

      const respuesta = await controlador.consultar(USUARIO_GESTOR);

      expect(servicio.consultar).toHaveBeenCalledTimes(1);
      expect(servicio.consultar).toHaveBeenCalledWith(GESTOR_ID);
      expect(respuesta).toBeInstanceOf(LimitesUsoResponseDto);
      expect(respuesta).toEqual({
        limiteDiarioMinutos: 120,
        limiteSemanalMinutos: 600,
      });
    });

    it('lanza NotFoundException 404 GESTOR_NO_ENCONTRADO si el servicio devuelve error', async () => {
      servicio.consultar.mockResolvedValue(
        left(GestorNoEncontradoError.create()),
      );

      await expect(controlador.consultar(USUARIO_GESTOR)).rejects.toMatchObject(
        {
          status: HttpStatus.NOT_FOUND,
          response: {
            codigo: 'GESTOR_NO_ENCONTRADO',
            mensaje: 'No existe el gestor',
          },
        },
      );
      await expect(
        controlador.consultar(USUARIO_GESTOR),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('cambiar', () => {
    it('delega con usuario.gestorId y el dto y devuelve LimitesUsoResponseDto', async () => {
      const dto = { limiteDiarioMinutos: 90, limiteSemanalMinutos: null };
      const limites = LimitesUso.create({
        limiteDiarioMinutos: 90,
        limiteSemanalMinutos: null,
      }).value as LimitesUso;
      servicio.cambiar.mockResolvedValue(right(limites));

      const respuesta = await controlador.cambiar(USUARIO_GESTOR, dto);

      expect(servicio.cambiar).toHaveBeenCalledTimes(1);
      expect(servicio.cambiar).toHaveBeenCalledWith(GESTOR_ID, dto);
      expect(respuesta).toBeInstanceOf(LimitesUsoResponseDto);
      expect(respuesta).toEqual({
        limiteDiarioMinutos: 90,
        limiteSemanalMinutos: null,
      });
    });

    it('traduce GestorNoEncontradoError a NotFoundException mediante ErrorLimitesHttpMapper', async () => {
      servicio.cambiar.mockResolvedValue(
        left(GestorNoEncontradoError.create()),
      );

      await expect(
        controlador.cambiar(USUARIO_GESTOR, { limiteDiarioMinutos: 60 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('traduce LimitesUsoNoValidosError a BadRequestException mediante ErrorLimitesHttpMapper', async () => {
      servicio.cambiar.mockResolvedValue(
        left(LimitesUsoNoValidosError.create('limiteDiarioMinutos')),
      );

      await expect(
        controlador.cambiar(USUARIO_GESTOR, { limiteDiarioMinutos: -1 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
