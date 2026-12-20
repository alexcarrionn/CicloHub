import { Injectable } from '@nestjs/common';
import { Reloj } from '../dominio/reloj';

/** Reloj real del sistema. */
@Injectable()
export class RelojSistema extends Reloj {
  ahora(): Date {
    return new Date();
  }
}
