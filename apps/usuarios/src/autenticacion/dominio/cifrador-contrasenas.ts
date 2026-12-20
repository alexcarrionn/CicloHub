/** Puerto que cifra contraseñas y las comprueba contra su hash. */
export abstract class CifradorContrasenas {
  /**
   * Dice si la contraseña corresponde al hash. Si `hash` es `null` (el usuario
   * no existe) devuelve `false`, pero tiene que tardar lo mismo: si no, el
   * tiempo de respuesta revelaría qué emails están registrados.
   */
  abstract comparar(contrasena: string, hash: string | null): Promise<boolean>;

  /**
   * Devuelve el hash de la contraseña, que es lo único que se guarda. Lo usa
   * la solicitud de alta del gestor.
   */
  abstract cifrar(contrasena: string): Promise<string>;
}
