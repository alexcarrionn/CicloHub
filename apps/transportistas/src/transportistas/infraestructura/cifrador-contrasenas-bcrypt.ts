import { Injectable } from '@nestjs/common';
import { hash } from 'bcryptjs';
import { CifradorContrasenas } from '../dominio/cifrador-contrasenas';

/** Coste de bcrypt: cada unidad más duplica el tiempo de cálculo. */
export const COSTE_BCRYPT = 10;

@Injectable()
export class CifradorContrasenasBcrypt extends CifradorContrasenas {
  cifrar(contrasena: string): Promise<string> {
    return hash(contrasena, COSTE_BCRYPT);
  }
}
