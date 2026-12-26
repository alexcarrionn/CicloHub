import { CifradorContrasenas } from '../../transportistas/dominio/cifrador-contrasenas';
import { RepositorioTransportistas } from '../../transportistas/dominio/repositorio-transportistas';
import { TransportistaPersistenciaMapper } from '../../transportistas/infraestructura/transportista-persistencia.mapper';
import { CredencialesIncorrectasError } from '../dominio/errores/credenciales-incorrectas.error';
import { ServicioAutenticacionImpl } from './servicio-autenticacion-impl';

const CREDENCIALES = {
  email: 'lucia@ejemplo.es',
  contrasena: 'contrasena-de-ejemplo',
};
const HASH = 'hash-de-ejemplo';
const TRANSPORTISTA = TransportistaPersistenciaMapper.aDominio({
  id: '9a4c1a52-0f0b-4b53-9d0a-0d9f2f3a7c11',
  nombreCompleto: 'Lucía Martín Gómez',
  email: CREDENCIALES.email,
  hashContrasena: HASH,
});

// Caja blanca: caminos de validar().
describe('ServicioAutenticacionImpl', () => {
  const findByEmail = jest.fn<
    ReturnType<RepositorioTransportistas['findByEmail']>,
    []
  >();
  const comparar = jest.fn<
    ReturnType<CifradorContrasenas['comparar']>,
    [string, string | null]
  >();
  let servicio: ServicioAutenticacionImpl;

  beforeEach(() => {
    servicio = new ServicioAutenticacionImpl(
      { findByEmail, save: jest.fn() },
      { comparar, cifrar: jest.fn() },
    );
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('devuelve la cuenta si el email y la contraseña son correctos', async () => {
    findByEmail.mockResolvedValue(TRANSPORTISTA);
    comparar.mockResolvedValue(true);

    const resultado = await servicio.validar(CREDENCIALES);

    expect(resultado.isRight()).toBe(true);
    expect(resultado.value).toBe(TRANSPORTISTA);
    expect(comparar).toHaveBeenCalledWith(CREDENCIALES.contrasena, HASH);
  });

  it('rechaza un email que no existe, pero compara igualmente', async () => {
    findByEmail.mockResolvedValue(null);
    comparar.mockResolvedValue(false);

    const resultado = await servicio.validar(CREDENCIALES);

    expect(resultado.value).toBeInstanceOf(CredencialesIncorrectasError);
    expect(comparar).toHaveBeenCalledWith(CREDENCIALES.contrasena, null);
  });

  it('rechaza una contraseña incorrecta', async () => {
    findByEmail.mockResolvedValue(TRANSPORTISTA);
    comparar.mockResolvedValue(false);

    const resultado = await servicio.validar(CREDENCIALES);

    expect(resultado.value).toBeInstanceOf(CredencialesIncorrectasError);
  });
});
