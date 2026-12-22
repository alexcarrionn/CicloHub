import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

/**
 * Datos con los que un gestor pide el alta. Aquí solo se comprueba que estén
 * y sean texto: el formato del email y del teléfono, el plan y la longitud de
 * la contraseña los comprueba el dominio, para no repetir las reglas.
 */
export class SolicitarAltaRequestDto {
  @ApiProperty({ example: 'Lucía' })
  @IsString()
  @IsNotEmpty()
  nombre!: string;

  @ApiProperty({ example: 'Martínez Pérez' })
  @IsString()
  @IsNotEmpty()
  apellidos!: string;

  /** Empresa o municipio que contrata el servicio. */
  @ApiProperty({ example: 'Ayuntamiento de Murcia' })
  @IsString()
  @IsNotEmpty()
  organizacion!: string;

  /** Prefijo internacional obligatorio (de 1 a 3 cifras) y 9 cifras. */
  @ApiProperty({ example: '+34968000000' })
  @IsString()
  @IsNotEmpty()
  telefono!: string;

  @ApiProperty({ example: 'lucia@ayto-ejemplo.es' })
  @IsString()
  @IsNotEmpty()
  email!: string;

  /** Al menos 8 caracteres. Se guarda cifrada y nunca se devuelve. */
  @ApiProperty({ example: 'contrasena-de-ejemplo' })
  @IsString()
  @IsNotEmpty()
  contrasena!: string;

  /** `BASICO` o `PREMIUM`. */
  @ApiProperty({ example: 'BASICO', enum: ['BASICO', 'PREMIUM'] })
  @IsString()
  @IsNotEmpty()
  plan!: string;
}
