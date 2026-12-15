import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { compare, hash as cifrar } from 'bcryptjs';
import { CifradorContrasenas } from '../dominio/cifrador-contrasenas';

/**
 * Coste de bcrypt: cada unidad más duplica el tiempo de cálculo. Los hashes
 * que se guarden tienen que usar este mismo coste.
 */
export const COSTE_BCRYPT = 10;

@Injectable()
export class CifradorContrasenasBcrypt extends CifradorContrasenas {
  /**
   * Hash de un texto al azar con el que se compara cuando el usuario no existe.
   * Al tener el mismo coste que los reales, la comparación tarda lo mismo. Se
   * calcula una sola vez, al arrancar.
   */
  private readonly hashSenuelo = cifrar(randomUUID(), COSTE_BCRYPT);

  async comparar(contrasena: string, hash: string | null): Promise<boolean> {
    const coincide = await compare(
      contrasena,
      hash ?? (await this.hashSenuelo),
    );
    return hash !== null && coincide;
  }
}
