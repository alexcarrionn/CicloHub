/** Puerto que cifra las contraseñas y las comprueba contra su hash. */
export abstract class CifradorContrasenas {
  /** Devuelve el hash, que es lo único que se guarda. */
  abstract cifrar(contrasena: string): Promise<string>;

  /**
   * Dice si la contraseña corresponde al hash. Si `hash` es `null` (la cuenta
   * no existe) devuelve `false`, pero tiene que tardar lo mismo: si no, el
   * tiempo de respuesta revelaría qué emails están registrados.
   */
  abstract comparar(contrasena: string, hash: string | null): Promise<boolean>;
}
