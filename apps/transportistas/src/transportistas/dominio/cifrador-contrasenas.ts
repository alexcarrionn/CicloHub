/** Puerto que cifra las contraseñas. */
export abstract class CifradorContrasenas {
  /** Devuelve el hash, que es lo único que se guarda. */
  abstract cifrar(contrasena: string): Promise<string>;
}
