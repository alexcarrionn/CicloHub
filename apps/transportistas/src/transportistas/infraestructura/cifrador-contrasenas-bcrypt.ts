import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { compare, hash } from 'bcryptjs';
import { CifradorContrasenas } from '../dominio/cifrador-contrasenas';

/** Coste de bcrypt: cada unidad más duplica el tiempo de cálculo. */
export const COSTE_BCRYPT = 10;

@Injectable()
export class CifradorContrasenasBcrypt extends CifradorContrasenas {
  /** Hash con el que se compara cuando la cuenta no existe. */
  private readonly hashSenuelo = hash(randomUUID(), COSTE_BCRYPT);

  cifrar(contrasena: string): Promise<string> {
    return hash(contrasena, COSTE_BCRYPT);
  }

  async comparar(
    contrasena: string,
    hashGuardado: string | null,
  ): Promise<boolean> {
    const coincide = await compare(
      contrasena,
      hashGuardado ?? (await this.hashSenuelo),
    );
    return hashGuardado !== null && coincide;
  }
}
