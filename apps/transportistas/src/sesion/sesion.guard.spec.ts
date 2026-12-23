import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { SesionGuard } from './sesion.guard';
import type { PeticionConSesion } from './transportista-en-sesion';

function contextoCon(peticion: PeticionConSesion): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => peticion }),
  } as unknown as ExecutionContext;
}

describe('SesionGuard', () => {
  const guard = new SesionGuard();

  it('deja pasar si hay un transportista en la sesión', () => {
    const peticion = {
      session: { transportista: { id: 't1', nombre: 'Lucía' } },
    };

    expect(guard.canActivate(contextoCon(peticion))).toBe(true);
  });

  it.each([
    ['sin sesión', {}],
    ['con sesión pero sin transportista', { session: {} }],
  ])('%s lanza 401', (_caso, peticion: PeticionConSesion) => {
    expect(() => guard.canActivate(contextoCon(peticion))).toThrow(
      UnauthorizedException,
    );
  });
});
