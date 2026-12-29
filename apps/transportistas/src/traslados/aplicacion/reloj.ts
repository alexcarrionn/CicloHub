/** Hora actual, inyectable para que las pruebas no dependan del reloj real. */
export abstract class Reloj {
  abstract ahora(): Date;
}
