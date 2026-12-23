import { Injectable } from '@nestjs/common';
import { Reloj } from '../aplicacion/reloj';

@Injectable()
export class RelojSistema extends Reloj {
  ahora(): Date {
    return new Date();
  }
}
