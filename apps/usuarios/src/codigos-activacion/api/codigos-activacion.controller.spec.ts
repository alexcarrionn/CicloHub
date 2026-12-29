import {
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { UsuarioAutenticado } from '@app/contratos';
import { left, right, UnexpectedError } from '@app/shared';
import { Codigo } from '../dominio/codigo';
import { CodigoActivacion } from '../dominio/codigo-activacion';
import { CodigoActivacionNoEncontradoError } from '../dominio/errores/codigo-activacion-no-encontrado.error';
import { CodigoActivacionNoGeneradoError } from '../dominio/errores/codigo-activacion-no-generado.error';
import { EstadoCodigoActivacion } from '../dominio/estado-codigo-activacion';
import { CodigosActivacionController } from './codigos-activacion.controller';

const GESTOR: UsuarioAutenticado = {
  usuarioId: 'f1c5a2d0-0000-4000-8000-000000000001',
  rol: 'GESTOR',
  gestorId: '3b241101-e2bb-4255-8caf-4136c566a962',
};

const codigoActivacion = CodigoActivacion.create({
  codigo: Codigo.create('K7MX2QPA').value as Codigo,
  gestorId: GESTOR.gestorId as string,
  ahora: new Date('2026-12-14T10:00:00.000Z'),
});
const CON_ESTADO = { codigoActivacion, estado: EstadoCodigoActivacion.EMITIDO };

function crearRespuesta() {
  const res = {
    status: jest.fn(),
    location: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  res.location.mockReturnValue(res);
  return res;
}

const peticion = {
  protocol: 'http',
  path: '/codigos-activacion',
  get: () => 'localhost:3001',
} as unknown as Request;

describe('CodigosActivacionController', () => {
  let generar: jest.Mock;
  let consultar: jest.Mock;
  let controlador: CodigosActivacionController;

  beforeEach(() => {
    generar = jest.fn();
    consultar = jest.fn();
    controlador = new CodigosActivacionController({
      generar,
      consultar,
    });
  });

  describe('POST /codigos-activacion', () => {
    it('genera el código para el gestor del token y responde 201 con Location', async () => {
      generar.mockResolvedValue(right(CON_ESTADO));
      const res = crearRespuesta();

      await controlador.generar(GESTOR, peticion, res as unknown as Response);

      expect(generar).toHaveBeenCalledWith(GESTOR.gestorId);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.CREATED);
      expect(res.location).toHaveBeenCalledWith(
        `http://localhost:3001/codigos-activacion/${codigoActivacion.id.value}`,
      );
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ codigo: 'K7MX2QPA', estado: 'EMITIDO' }),
      );
    });

    it('si no hay código libre lanza 500 y no responde nada más', async () => {
      generar.mockResolvedValue(left(CodigoActivacionNoGeneradoError.create()));
      const res = crearRespuesta();

      await expect(
        controlador.generar(GESTOR, peticion, res as unknown as Response),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('GET /codigos-activacion/:id', () => {
    it('consulta con el gestor del token, nunca con otro', async () => {
      consultar.mockResolvedValue(right(CON_ESTADO));

      const dto = await controlador.consultar(
        GESTOR,
        codigoActivacion.id.value,
      );

      expect(consultar).toHaveBeenCalledWith(
        codigoActivacion.id.value,
        GESTOR.gestorId,
      );
      expect(dto.id).toBe(codigoActivacion.id.value);
    });

    it('un código de otro gestor responde 404 sin revelar que existe', async () => {
      consultar.mockResolvedValue(
        left(CodigoActivacionNoEncontradoError.create()),
      );

      await expect(
        controlador.consultar(GESTOR, codigoActivacion.id.value),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('un fallo inesperado responde 500', async () => {
      consultar.mockResolvedValue(left(UnexpectedError.create(new Error())));

      await expect(
        controlador.consultar(GESTOR, codigoActivacion.id.value),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
    });
  });
});
