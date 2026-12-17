import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RolToken } from '@app/contratos';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';

@Roles('ADMIN')
class ControladorDeAdmin {
  sinRolesPropios(this: void) {}

  @Roles('GESTOR')
  soloGestor(this: void) {}

  @Roles('GESTOR', 'ADMIN')
  gestorOAdmin(this: void) {}
}

type Metodo = keyof ControladorDeAdmin;

function contextoDe(
  metodo: Metodo,
  rol: RolToken,
  clase: object = ControladorDeAdmin,
): ExecutionContext {
  return {
    getClass: () => clase,
    getHandler: () => ControladorDeAdmin.prototype[metodo],
    switchToHttp: () => ({ getRequest: () => ({ usuario: { rol } }) }),
  } as unknown as ExecutionContext;
}

// Caja blanca: roles del método, roles de la clase y sin roles.
describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  function errorAlActivar(contexto: ExecutionContext): unknown {
    try {
      guard.canActivate(contexto);
      return undefined;
    } catch (error) {
      return error;
    }
  }

  it.each<[Metodo, RolToken]>([
    ['soloGestor', 'GESTOR'],
    ['gestorOAdmin', 'GESTOR'],
    ['gestorOAdmin', 'ADMIN'],
    ['sinRolesPropios', 'ADMIN'],
  ])('en %s deja pasar a un %s', (metodo, rol) => {
    expect(guard.canActivate(contextoDe(metodo, rol))).toBe(true);
  });

  it.each<[Metodo, RolToken]>([
    ['soloGestor', 'USUARIO'],
    ['soloGestor', 'ADMIN'],
    ['gestorOAdmin', 'USUARIO'],
    ['sinRolesPropios', 'GESTOR'],
  ])('en %s rechaza a un %s', (metodo, rol) => {
    const error = errorAlActivar(contextoDe(metodo, rol));

    expect(error).toBeInstanceOf(ForbiddenException);
    expect((error as ForbiddenException).getResponse()).toEqual({
      codigo: 'SIN_PERMISOS',
      mensaje: 'No tienes permisos para realizar esta acción',
    });
  });

  it('no deja pasar a nadie si no hay @Roles ni en el método ni en la clase', () => {
    const claseSinRoles = {};

    const error = errorAlActivar(
      contextoDe('sinRolesPropios', 'ADMIN', claseSinRoles),
    );

    expect(error).toBeInstanceOf(ForbiddenException);
  });
});
