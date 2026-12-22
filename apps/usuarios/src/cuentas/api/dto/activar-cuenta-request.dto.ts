import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsString } from 'class-validator';

/**
 * Datos con los que un usuario completa su alta con el código de activación
 * que le dio su gestor. Aquí solo se comprueba que estén y sean del tipo
 * correcto: los formatos, la edad y la política los comprueba el dominio.
 *
 * No lleva `gestorId`: sale del código. Si alguien lo envía, la validación lo
 * rechaza como campo no permitido.
 */
export class ActivarCuentaRequestDto {
  /** Código de activación que entregó el gestor (8 caracteres). */
  @ApiProperty({ example: 'K7MX2QPA' })
  @IsString()
  @IsNotEmpty()
  codigo!: string;

  @ApiProperty({ example: 'ana@ejemplo.es' })
  @IsString()
  @IsNotEmpty()
  email!: string;

  /** Al menos 8 caracteres. Se guarda cifrada y nunca se devuelve. */
  @ApiProperty({ example: 'contrasena-de-ejemplo' })
  @IsString()
  @IsNotEmpty()
  contrasena!: string;

  @ApiProperty({ example: 'Ana' })
  @IsString()
  @IsNotEmpty()
  nombre!: string;

  @ApiProperty({ example: 'García López' })
  @IsString()
  @IsNotEmpty()
  apellidos!: string;

  /** Prefijo internacional obligatorio (de 1 a 3 cifras) y 9 cifras. */
  @ApiProperty({ example: '+34600000000' })
  @IsString()
  @IsNotEmpty()
  telefono!: string;

  /** AAAA-MM-DD. Hay que tener al menos 16 años. */
  @ApiProperty({ example: '2000-02-29' })
  @IsString()
  @IsNotEmpty()
  fechaNacimiento!: string;

  /**
   * Si acepta la política de privacidad (E3-82). Es obligatorio enviarlo; si
   * llega `false`, el dominio responde POLITICA_NO_ACEPTADA.
   */
  @ApiProperty({ example: true })
  @IsBoolean()
  @IsNotEmpty()
  aceptaPrivacidad!: boolean;
}
