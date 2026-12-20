/** La hora actual. Es un puerto para poder fijarla en las pruebas. */
export abstract class Reloj {
  abstract ahora(): Date;
}
