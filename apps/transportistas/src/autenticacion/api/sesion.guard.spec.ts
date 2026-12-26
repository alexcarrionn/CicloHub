import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { UsuarioSesion } from './sesion';
import { SesionGuard } from './sesion.guard';

function contextoCon(usuario?: UsuarioSesion): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ session: { usuario } }) }),
  } as unknown as ExecutionContext;
}

describe('SesionGuard', () => {
  const guard = new SesionGuard();

  it('deja pasar con la sesión iniciada', () => {
    const contexto = contextoCon({ id: '1', nombre: 'Lucía Martín Gómez' });

    expect(guard.canActivate(contexto)).toBe(true);
  });

  it('no deja pasar sin sesión', () => {
    expect(() => guard.canActivate(contextoCon())).toThrow(
      UnauthorizedException,
    );
  });
});
