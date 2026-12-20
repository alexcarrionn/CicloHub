import { Injectable } from '@nestjs/common';
import { Reloj } from '../aplicacion/reloj';

/** El reloj del sistema. */
@Injectable()
export class RelojSistema extends Reloj {
  ahora(): Date {
    return new Date();
  }
}
