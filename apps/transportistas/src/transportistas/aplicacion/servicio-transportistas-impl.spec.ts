import { CifradorContrasenas } from '../dominio/cifrador-contrasenas';
import { EmailRepetidoError } from '../dominio/errores/email-repetido.error';
import { RepositorioTransportistas } from '../dominio/repositorio-transportistas';
import { Transportista } from '../dominio/transportista';
import { ServicioTransportistasImpl } from './servicio-transportistas-impl';

const REGISTRO = {
  nombreCompleto: 'Lucía Martín Gómez',
  email: 'lucia@ejemplo.es',
  contrasena: 'contrasena-de-ejemplo',
};
const HASH = 'hash-de-ejemplo';

// Caja blanca: caminos de registrar() una vez validados los datos.
describe('ServicioTransportistasImpl', () => {
  const findByEmail = jest.fn<
    ReturnType<RepositorioTransportistas['findByEmail']>,
    []
  >();
  const save = jest.fn<Promise<void>, [Transportista]>();
  const cifrar = jest.fn<ReturnType<CifradorContrasenas['cifrar']>, [string]>();
  let servicio: ServicioTransportistasImpl;

  beforeEach(() => {
    cifrar.mockResolvedValue(HASH);
    servicio = new ServicioTransportistasImpl(
      { findByEmail, save },
      { cifrar, comparar: jest.fn() },
    );
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('guarda la cuenta con el hash de la contraseña', async () => {
    findByEmail.mockResolvedValue(null);

    const resultado = await servicio.registrar(REGISTRO);

    expect(resultado.isRight()).toBe(true);
    expect(cifrar).toHaveBeenCalledWith(REGISTRO.contrasena);
    expect(save).toHaveBeenCalledTimes(1);
    const [[guardado]] = save.mock.calls;
    expect(guardado.email.valor).toBe(REGISTRO.email);
    expect(guardado.hashContrasena).toBe(HASH);
  });

  it('rechaza un email repetido y no guarda nada', async () => {
    findByEmail.mockResolvedValue(null);
    await servicio.registrar(REGISTRO);
    const [[existente]] = save.mock.calls;
    save.mockClear();
    findByEmail.mockResolvedValue(existente);

    const resultado = await servicio.registrar(REGISTRO);

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(EmailRepetidoError);
    expect(save).not.toHaveBeenCalled();
  });
});
