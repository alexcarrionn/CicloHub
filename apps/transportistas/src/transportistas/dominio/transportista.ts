import { randomUUID } from 'node:crypto';
import { Email } from './email';
import { NombreCompleto } from './nombre-completo';

export interface TransportistaProps {
  nombreCompleto: NombreCompleto;
  email: Email;
  /** Hash de la contraseña. Nunca la contraseña en claro. */
  hashContrasena: string;
}

/** Cuenta de un transportista. Sus datos ya llegan validados. */
export class Transportista {
  private constructor(
    private readonly props: TransportistaProps,
    readonly id: string,
  ) {}

  /** Para reconstruir una cuenta guardada se le pasa su `id`. */
  static create(
    props: TransportistaProps,
    id: string = randomUUID(),
  ): Transportista {
    return new Transportista(props, id);
  }

  get nombreCompleto(): NombreCompleto {
    return this.props.nombreCompleto;
  }

  get email(): Email {
    return this.props.email;
  }

  get hashContrasena(): string {
    return this.props.hashContrasena;
  }
}
