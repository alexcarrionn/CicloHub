import { ConflictException, NotFoundException } from '@nestjs/common';
import type { UsuarioAutenticado } from '@app/contratos';
import { left, right, UniqueEntityID } from '@app/shared';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import type { ServicioDevoluciones } from '../aplicacion/servicio-devoluciones';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { EstadoBici } from '../dominio/estado-bici';
import { DevolucionesController } from './devoluciones.controller';
import type { OcuparAnclajeRequestDto } from './dto/ocupar-anclaje.dto';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const BICICLETA_ID = '0d5f6a1e-8c3b-4f27-9a64-7b1e2c3d4f50';
const ESTACION_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';

const USUARIO: UsuarioAutenticado = {
  usuarioId: 'a3c1e5f0-1111-4222-8333-444455556666',
  rol: 'USUARIO',
  gestorId: GESTOR_ID,
};

const DATOS: OcuparAnclajeRequestDto = {
  intentoId: '5b0c3f1e-8a2d-4c6e-9f10-2a3b4c5d6e7f',
  alquilerId: 'f2d3c1a0-1b2c-4d5e-8f90-123456789abc',
  bicicletaId: BICICLETA_ID,
  estacionId: ESTACION_ID,
  averiada: false,
};

function biciDisponible(): Bicicleta {
  return Bicicleta.create(
    {
      codigoBicicleta: 'BICI-3B241101E2BB',
      modelo: 'Urbana 3',
      estado: EstadoBici.DISPONIBLE,
      fechaAlta: new Date('2026-12-17T10:00:00Z'),
      gestorId: GESTOR_ID,
      fechaBaja: null,
      motivoBaja: null,
    },
    UniqueEntityID.create(BICICLETA_ID),
  ).value as Bicicleta;
}

describe('DevolucionesController (ruta interna de E3-72)', () => {
  let ocuparAnclaje: jest.Mock;
  let controlador: DevolucionesController;

  beforeEach(() => {
    ocuparAnclaje = jest.fn();
    controlador = new DevolucionesController({
      ocuparAnclaje,
    } as unknown as ServicioDevoluciones);
  });

  it('pasa al servicio el gestor y el usuario del token, no los del cuerpo', async () => {
    ocuparAnclaje.mockResolvedValue(right(biciDisponible()));

    await controlador.ocupar(DATOS, USUARIO);

    expect(ocuparAnclaje).toHaveBeenCalledWith({
      intentoId: DATOS.intentoId,
      gestorId: GESTOR_ID,
      usuarioId: USUARIO.usuarioId,
      bicicletaId: BICICLETA_ID,
      estacionId: ESTACION_ID,
      averiada: false,
    });
  });

  it('devuelve la bici anclada como DTO', async () => {
    ocuparAnclaje.mockResolvedValue(right(biciDisponible()));

    const dto = await controlador.ocupar(DATOS, USUARIO);

    expect(dto).toEqual(
      expect.objectContaining({ id: BICICLETA_ID, estado: 'DISPONIBLE' }),
    );
  });

  it('pasa también la avería que ha reportado el usuario', async () => {
    ocuparAnclaje.mockResolvedValue(right(biciDisponible()));

    await controlador.ocupar({ ...DATOS, averiada: true }, USUARIO);

    expect(ocuparAnclaje).toHaveBeenCalledWith(
      expect.objectContaining({ averiada: true }),
    );
  });

  // Caja blanca: la rama `?? ''` de un token sin gestor (no debería llegar,
  // porque AutenticacionGuard lo exige a USUARIO): no busca en ningún gestor.
  it('sin gestor en el token pasa un gestor vacío, que no coincide con ninguno', async () => {
    ocuparAnclaje.mockResolvedValue(left(BicicletaNoEncontradaError.create()));

    await expect(
      controlador.ocupar(DATOS, { ...USUARIO, gestorId: null }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(ocuparAnclaje).toHaveBeenCalledWith(
      expect.objectContaining({ gestorId: '' }),
    );
  });

  it('con la estación llena responde 409 ESTACION_LLENA', async () => {
    ocuparAnclaje.mockResolvedValue(left(AnclajeNoDisponibleError.create()));

    const error = await controlador
      .ocupar(DATOS, USUARIO)
      .catch((excepcion: unknown) => excepcion);

    expect(error).toBeInstanceOf(ConflictException);
  });
});
