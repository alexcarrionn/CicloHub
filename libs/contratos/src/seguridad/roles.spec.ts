import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles';
import type { RolToken } from './token';
import type { UsuarioAutenticado } from './usuario-autenticado';

function contexto(usuario?: UsuarioAutenticado): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ usuario }) }),
  } as unknown as ExecutionContext;
}

function guardCon(roles: RolToken[] | undefined): RolesGuard {
  const reflector = {
    getAllAndOverride: () => roles,
  } as unknown as Reflector;
  return new RolesGuard(reflector);
}

const GESTOR: UsuarioAutenticado = {
  usuarioId: 'u-1',
  rol: 'GESTOR',
  gestorId: '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10',
};

describe('RolesGuard', () => {
  // Cerrado por defecto: un endpoint sin @Roles no queda abierto
  it.each([
    ['sin @Roles', undefined],
    ['con @Roles vacío', []],
  ])('%s responde 403 a cualquier usuario', (_caso, roles) => {
    expect(() => guardCon(roles).canActivate(contexto(GESTOR))).toThrow(
      ForbiddenException,
    );
  });

  it('deja pasar si el rol está entre los permitidos', () => {
    expect(guardCon(['GESTOR']).canActivate(contexto(GESTOR))).toBe(true);
  });

  it('responde 403 si el rol no está entre los permitidos', () => {
    expect(() =>
      guardCon(['GESTOR']).canActivate(contexto({ ...GESTOR, rol: 'USUARIO' })),
    ).toThrow(ForbiddenException);
  });

  it('responde 403 si no hay usuario (falta AutenticacionGuard)', () => {
    expect(() => guardCon(['GESTOR']).canActivate(contexto())).toThrow(
      ForbiddenException,
    );
  });
});
