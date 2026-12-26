import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { configurarApp } from './configurar-app';

describe('configurarApp de prestamos', () => {
  it('instala el ValidationPipe global común', () => {
    const useGlobalPipes = jest.fn();

    configurarApp({ useGlobalPipes } as unknown as INestApplication);

    expect(useGlobalPipes).toHaveBeenCalledTimes(1);
    expect(useGlobalPipes).toHaveBeenCalledWith(expect.any(ValidationPipe));
  });
});
