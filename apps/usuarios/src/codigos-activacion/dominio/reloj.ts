/**
 * Puerto que da la fecha actual. Las reglas que dependen del tiempo (la
 * caducidad del código) se prueban con un reloj fijo.
 */
export abstract class Reloj {
  abstract ahora(): Date;
}
