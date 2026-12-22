import { ConfigService } from '@nestjs/config';
import { Email } from '../dominio/email';
import { EstadoUsuario } from '../dominio/estado-usuario';
import { Rol } from '../dominio/rol';
import { Usuario } from '../dominio/usuario';
import { RepositorioUsuariosEnMemoria } from './repositorio-usuarios-en-memoria';
import {
  SemillaAdmin,
  VARIABLE_CONTRASENA_ADMIN,
  VARIABLE_EMAIL_ADMIN,
} from './semilla-admin';

const EMAIL = 'admin@ciclohub.es';
const CONTRASENA = 'contrasena-del-admin';
const HASH = '$2b$10$hash-de-prueba';

describe('SemillaAdmin', () => {
  let usuarios: RepositorioUsuariosEnMemoria;
  const cifrar = jest.fn();

  /** Semilla con esas variables de entorno. */
  function semilla(entorno: Record<string, string>): SemillaAdmin {
    const config = { get: (clave: string) => entorno[clave] };
    return new SemillaAdmin(config as unknown as ConfigService, usuarios, {
      cifrar,
      comparar: jest.fn(),
    });
  }

  const entornoCompleto = {
    [VARIABLE_EMAIL_ADMIN]: EMAIL,
    [VARIABLE_CONTRASENA_ADMIN]: CONTRASENA,
  };

  beforeEach(() => {
    usuarios = new RepositorioUsuariosEnMemoria();
    cifrar.mockResolvedValue(HASH);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('crea el admin activo, sin gestor y con la contraseña cifrada', async () => {
    await semilla(entornoCompleto).onApplicationBootstrap();

    const admin = await usuarios.findByEmail(
      Email.create(EMAIL).value as Email,
    );
    expect(admin).toMatchObject({
      rol: Rol.ADMIN,
      estado: EstadoUsuario.ACTIVO,
      gestorId: null,
      hashContrasena: HASH,
    });
    expect(cifrar).toHaveBeenCalledWith(CONTRASENA);
  });

  it('es idempotente: si ya existe no crea otro ni cambia su contraseña', async () => {
    await semilla(entornoCompleto).onApplicationBootstrap();
    cifrar.mockResolvedValue('$2b$10$otro-hash');

    await semilla(entornoCompleto).onApplicationBootstrap();

    expect(usuarios.todas()).toHaveLength(1);
    expect(usuarios.todas()[0].hashContrasena).toBe(HASH);
  });

  it('no toca un usuario que ya tenga ese email', async () => {
    const existente = Usuario.create({
      email: Email.create(EMAIL).value as Email,
      hashContrasena: HASH,
      rol: Rol.ADMIN,
      estado: EstadoUsuario.ACTIVO,
      gestorId: null,
      datosPersonales: null,
      privacidadAceptadaEn: null,
    }).value as Usuario;
    await usuarios.save(existente);

    await semilla(entornoCompleto).onApplicationBootstrap();

    expect(usuarios.todas()).toEqual([existente]);
    expect(cifrar).not.toHaveBeenCalled();
  });

  it('sin ninguna de las dos variables no crea nada', async () => {
    await semilla({}).onApplicationBootstrap();

    expect(usuarios.todas()).toHaveLength(0);
  });

  // Caja negra: configuraciones incompletas o no válidas.
  it.each([
    ['falta la contraseña', { [VARIABLE_EMAIL_ADMIN]: EMAIL }],
    ['falta el email', { [VARIABLE_CONTRASENA_ADMIN]: CONTRASENA }],
    [
      'el email no es válido',
      { ...entornoCompleto, [VARIABLE_EMAIL_ADMIN]: 'admin' },
    ],
    [
      'la contraseña tiene 7 caracteres',
      { ...entornoCompleto, [VARIABLE_CONTRASENA_ADMIN]: 'a'.repeat(7) },
    ],
  ])('lanza un error y no crea nada si %s', async (_caso, entorno) => {
    await expect(semilla(entorno).onApplicationBootstrap()).rejects.toThrow(
      Error,
    );

    expect(usuarios.todas()).toHaveLength(0);
  });

  it('acepta una contraseña de 8 caracteres justos', async () => {
    await semilla({
      ...entornoCompleto,
      [VARIABLE_CONTRASENA_ADMIN]: 'a'.repeat(8),
    }).onApplicationBootstrap();

    expect(usuarios.todas()).toHaveLength(1);
  });
});
