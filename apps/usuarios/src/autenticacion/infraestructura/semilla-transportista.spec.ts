import { ConfigService } from '@nestjs/config';
import { EstadoUsuario } from '../dominio/estado-usuario';
import { Rol } from '../dominio/rol';
import { RepositorioUsuariosEnMemoria } from './repositorio-usuarios-en-memoria';
import {
  SemillaAdmin,
  VARIABLE_CONTRASENA_ADMIN,
  VARIABLE_EMAIL_ADMIN,
} from './semilla-admin';
import {
  SemillaTransportista,
  VARIABLE_CONTRASENA_TRANSPORTISTA,
  VARIABLE_EMAIL_TRANSPORTISTA,
  VARIABLE_GESTOR_TRANSPORTISTA,
} from './semilla-transportista';

const EMAIL = 'transportistas@ciclohub.es';
const CONTRASENA = 'contrasena-de-la-app';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const HASH = '$2b$10$hash-de-prueba';

const ENTORNO = {
  [VARIABLE_EMAIL_TRANSPORTISTA]: EMAIL,
  [VARIABLE_CONTRASENA_TRANSPORTISTA]: CONTRASENA,
  [VARIABLE_GESTOR_TRANSPORTISTA]: GESTOR_ID,
};

describe('SemillaTransportista', () => {
  let usuarios: RepositorioUsuariosEnMemoria;
  const cifrador = { cifrar: jest.fn(), comparar: jest.fn() };

  const configuracion = (entorno: Record<string, string>) =>
    ({ get: (clave: string) => entorno[clave] }) as unknown as ConfigService;

  const arrancar = (entorno: Record<string, string>) =>
    new SemillaTransportista(
      configuracion(entorno),
      usuarios,
      cifrador,
    ).onApplicationBootstrap();

  beforeEach(() => {
    usuarios = new RepositorioUsuariosEnMemoria();
    cifrador.cifrar.mockResolvedValue(HASH);
  });

  it('crea la cuenta activa, con su gestor y la contraseña cifrada', async () => {
    await arrancar(ENTORNO);

    expect(usuarios.todas()).toHaveLength(1);
    expect(usuarios.todas()[0]).toMatchObject({
      rol: Rol.TRANSPORTISTA,
      estado: EstadoUsuario.ACTIVO,
      gestorId: GESTOR_ID,
      hashContrasena: HASH,
    });
    expect(cifrador.cifrar).toHaveBeenCalledWith(CONTRASENA);
  });

  it.each([
    ['con la misma configuración', ENTORNO],
    [
      'con otro gestor',
      { ...ENTORNO, [VARIABLE_GESTOR_TRANSPORTISTA]: OTRO_GESTOR_ID },
    ],
  ])('si ya existe no la cambia al arrancar %s', async (_caso, entorno) => {
    await arrancar(ENTORNO);

    await arrancar(entorno);

    expect(usuarios.todas()).toHaveLength(1);
    expect(usuarios.todas()[0].gestorId).toBe(GESTOR_ID);
  });

  it('no arranca si el email es el de una cuenta con otro rol', async () => {
    await new SemillaAdmin(
      configuracion({
        [VARIABLE_EMAIL_ADMIN]: EMAIL,
        [VARIABLE_CONTRASENA_ADMIN]: CONTRASENA,
      }),
      usuarios,
      cifrador,
    ).onApplicationBootstrap();

    await expect(arrancar(ENTORNO)).rejects.toThrow('otro rol');
  });

  it('sin ninguna de las tres variables no crea nada', async () => {
    await arrancar({});

    expect(usuarios.todas()).toHaveLength(0);
  });

  // Caja negra: configuraciones incompletas o no válidas.
  it.each([
    ['falta el email', { [VARIABLE_EMAIL_TRANSPORTISTA]: '' }],
    ['el email no es válido', { [VARIABLE_EMAIL_TRANSPORTISTA]: 'app' }],
    ['falta la contraseña', { [VARIABLE_CONTRASENA_TRANSPORTISTA]: '' }],
    [
      'la contraseña tiene 7 caracteres',
      { [VARIABLE_CONTRASENA_TRANSPORTISTA]: 'a'.repeat(7) },
    ],
    ['falta el gestor', { [VARIABLE_GESTOR_TRANSPORTISTA]: '' }],
    ['el gestor no es un UUID', { [VARIABLE_GESTOR_TRANSPORTISTA]: '123' }],
  ])('lanza un error y no crea nada si %s', async (_caso, cambios) => {
    await expect(arrancar({ ...ENTORNO, ...cambios })).rejects.toThrow(
      'TRANSPORTISTA_',
    );

    expect(usuarios.todas()).toHaveLength(0);
  });
});
