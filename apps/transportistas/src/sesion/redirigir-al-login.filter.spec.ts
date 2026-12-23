import { ArgumentsHost, UnauthorizedException } from '@nestjs/common';
import { RedirigirAlLoginFilter } from './redirigir-al-login.filter';

describe('RedirigirAlLoginFilter', () => {
  it('convierte el 401 del guard en una redirección al login', () => {
    const redirect = jest.fn();
    const host = {
      switchToHttp: () => ({ getResponse: () => ({ redirect }) }),
    } as unknown as ArgumentsHost;

    new RedirigirAlLoginFilter().catch(new UnauthorizedException(), host);

    expect(redirect).toHaveBeenCalledWith('/login');
  });
});
