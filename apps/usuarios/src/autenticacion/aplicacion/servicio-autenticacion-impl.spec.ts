import { Test } from '@nestjs/testing';
import { datosPersonalesDePrueba } from '../../../test/datos-personales-de-prueba';
import { CifradorContrasenas } from '../dominio/cifrador-contrasenas';
import { Usuario, UsuarioProps } from '../dominio/usuario';
import { Email } from '../dominio/email';
import { EmisorTokens } from '../dominio/emisor-tokens';
import { CredencialesNoValidasError } from '../dominio/errores/credenciales-no-validas.error';
import { CuentaNoActivadaError } from '../dominio/errores/cuenta-no-activada.error';
import { EmailNoValidoError } from '../dominio/errores/email-no-valido.error';
import { EstadoUsuario } from '../dominio/estado-usuario';
import { RepositorioUsuarios } from '../dominio/repositorio-usuarios';
import { Rol } from '../dominio/rol';
import { RepositorioUsuariosEnMemoria } from '../infraestructura/repositorio-usuarios-en-memoria';
import { ServicioAutenticacion } from './servicio-autenticacion';
import { ServicioAutenticacionImpl } from './servicio-autenticacion-impl';

const EMAIL = 'ana@um.es';
const CONTRASENA = 'contrasena-de-prueba';
const HASH = 'hash-de-prueba';
const GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const TOKEN = 'token-de-prueba';

describe('ServicioAutenticacionImpl', () => {
  const comparar = jest.fn();
  const emitir = jest.fn();
  let repositorio: RepositorioUsuariosEnMemoria;
  let servicio: ServicioAutenticacion;

  /** Guarda un usuario activo, con los cambios que se indiquen. */
  async function guardarUsuario(
    cambios: Partial<UsuarioProps> = {},
  ): Promise<Usuario> {
    const usuario = Usuario.create({
      email: Email.create(EMAIL).value as Email,
      hashContrasena: HASH,
      rol: Rol.USUARIO,
      estado: EstadoUsuario.ACTIVO,
      gestorId: GESTOR_ID,
      datosPersonales: datosPersonalesDePrueba(),
      privacidadAceptadaEn: null,
      ...cambios,
    }).value as Usuario;
    await repositorio.save(usuario);
    return usuario;
  }

  beforeEach(async () => {
    repositorio = new RepositorioUsuariosEnMemoria();
    emitir.mockResolvedValue(TOKEN);
    const modulo = await Test.createTestingModule({
      providers: [
        { provide: ServicioAutenticacion, useClass: ServicioAutenticacionImpl },
        { provide: RepositorioUsuarios, useValue: repositorio },
        { provide: CifradorContrasenas, useValue: { comparar } },
        { provide: EmisorTokens, useValue: { emitir } },
      ],
    }).compile();
    servicio = modulo.get(ServicioAutenticacion);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  // Caja blanca de iniciarSesion(): tres decisiones, así que la complejidad
  // ciclomática es 4 y hay 4 caminos independientes.
  describe('pruebas de camino básico', () => {
    it('C1: rechaza un email mal formado sin comparar la contraseña', async () => {
      const resultado = await servicio.iniciarSesion({
        email: 'ana.um.es',
        contrasena: CONTRASENA,
      });

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(EmailNoValidoError);
      expect(comparar).not.toHaveBeenCalled();
      expect(emitir).not.toHaveBeenCalled();
    });

    it('C2: rechaza unas credenciales que no son válidas sin emitir token', async () => {
      await guardarUsuario();
      comparar.mockResolvedValue(false);

      const resultado = await servicio.iniciarSesion({
        email: EMAIL,
        contrasena: CONTRASENA,
      });

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CredencialesNoValidasError);
      expect(emitir).not.toHaveBeenCalled();
    });

    it('C3: rechaza una cuenta pendiente de activación sin emitir token', async () => {
      await guardarUsuario({ estado: EstadoUsuario.PENDIENTE });
      comparar.mockResolvedValue(true);

      const resultado = await servicio.iniciarSesion({
        email: EMAIL,
        contrasena: CONTRASENA,
      });

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CuentaNoActivadaError);
      expect(emitir).not.toHaveBeenCalled();
    });

    it('C4: devuelve el token con el id, el rol y el gestor del usuario', async () => {
      const usuario = await guardarUsuario();
      comparar.mockResolvedValue(true);

      const resultado = await servicio.iniciarSesion({
        email: EMAIL,
        contrasena: CONTRASENA,
      });

      expect(resultado.isRight()).toBe(true);
      expect(resultado.value).toBe(TOKEN);
      expect(comparar).toHaveBeenCalledWith(CONTRASENA, HASH);
      expect(emitir).toHaveBeenCalledTimes(1);
      expect(emitir).toHaveBeenCalledWith({
        usuarioId: usuario.id.value,
        rol: Rol.USUARIO,
        gestorId: GESTOR_ID,
      });
    });
  });

  // Los valores falso de las dos condiciones (hay usuario y coincide) los
  // cubre C4.
  describe('pruebas de condición: usuario === null || !coincide', () => {
    it('usuario === null verdadero: rechaza aunque el cifrador diga que coincide', async () => {
      comparar.mockResolvedValue(true);

      const resultado = await servicio.iniciarSesion({
        email: EMAIL,
        contrasena: CONTRASENA,
      });

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CredencialesNoValidasError);
    });

    it('!coincide verdadero: rechaza aunque el usuario exista', async () => {
      await guardarUsuario();
      comparar.mockResolvedValue(false);

      const resultado = await servicio.iniciarSesion({
        email: EMAIL,
        contrasena: CONTRASENA,
      });

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CredencialesNoValidasError);
    });
  });

  describe('no revela qué emails están registrados', () => {
    it('compara la contraseña aunque el usuario no exista', async () => {
      comparar.mockResolvedValue(false);

      await servicio.iniciarSesion({ email: EMAIL, contrasena: CONTRASENA });

      expect(comparar).toHaveBeenCalledTimes(1);
      expect(comparar).toHaveBeenCalledWith(CONTRASENA, null);
    });

    it('no dice que la cuenta está pendiente si la contraseña es incorrecta', async () => {
      await guardarUsuario({ estado: EstadoUsuario.PENDIENTE });
      comparar.mockResolvedValue(false);

      const resultado = await servicio.iniciarSesion({
        email: EMAIL,
        contrasena: CONTRASENA,
      });

      expect(resultado.value).toBeInstanceOf(CredencialesNoValidasError);
    });
  });

  it('un ADMIN recibe un token sin gestor', async () => {
    await guardarUsuario({ rol: Rol.ADMIN, gestorId: null });
    comparar.mockResolvedValue(true);

    await servicio.iniciarSesion({ email: EMAIL, contrasena: CONTRASENA });

    expect(emitir).toHaveBeenCalledWith(
      expect.objectContaining({ rol: Rol.ADMIN, gestorId: null }),
    );
  });

  it('encuentra al usuario aunque el email se escriba en mayúsculas', async () => {
    await guardarUsuario();
    comparar.mockResolvedValue(true);

    const resultado = await servicio.iniciarSesion({
      email: ' ANA@um.es ',
      contrasena: CONTRASENA,
    });

    expect(resultado.isRight()).toBe(true);
  });

  it('propaga un fallo inesperado del repositorio', async () => {
    jest
      .spyOn(repositorio, 'findByEmail')
      .mockRejectedValue(new Error('La base de datos no responde'));

    const inicio = servicio.iniciarSesion({
      email: EMAIL,
      contrasena: CONTRASENA,
    });

    await expect(inicio).rejects.toThrow('La base de datos no responde');
  });
});
