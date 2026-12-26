/** La hora actual; puerto para que los casos de uso sean deterministas. */
export abstract class Reloj {
  abstract ahora(): Date;
}
