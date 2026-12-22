import { ApiProperty } from '@nestjs/swagger';
import { EstadoUsuario } from '../../../autenticacion/dominio/estado-usuario';
import { Rol } from '../../../autenticacion/dominio/rol';

/**
 * Cuenta recién activada. Por minimización (RGPD) no devuelve el teléfono, la
 * fecha de nacimiento ni nada de la contraseña.
 */
export class CuentaResponseDto {
  @ApiProperty({ example: '6f0c7a52-1d8e-4b7a-9c3e-2a1b5d4e8f90' })
  id!: string;

  @ApiProperty({ example: 'ana@ejemplo.es' })
  email!: string;

  /** Siempre `USUARIO`. */
  @ApiProperty({ enum: Rol, example: Rol.USUARIO })
  rol!: Rol;

  /** Siempre `ACTIVO`: ya puede iniciar sesión. */
  @ApiProperty({ enum: EstadoUsuario, example: EstadoUsuario.ACTIVO })
  estado!: EstadoUsuario;

  /** Gestor del código de activación. */
  @ApiProperty({ example: '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10' })
  gestorId!: string;
}
