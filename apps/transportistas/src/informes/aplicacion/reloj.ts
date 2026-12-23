/** Puerto del reloj, para fijar la fecha del informe en las pruebas. */
export abstract class Reloj {
  abstract ahora(): Date;
}
