import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

/**
 * Credenciales para iniciar sesión. El formato del email no se comprueba aquí
 * para no repetir la regla: la aplica el valor `Email` del dominio.
 */
export class IniciarSesionRequestDto {
  @ApiProperty({ example: 'ana@ejemplo.es' })
  @IsString()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({ example: 'contrasena-de-ejemplo' })
  @IsString()
  @IsNotEmpty()
  contrasena!: string;
}
