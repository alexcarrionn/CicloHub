import { ApiProperty } from '@nestjs/swagger';
import { EstadoCodigoActivacion } from '../dominio/estado-codigo-activacion';

/** Código de activación, tal como lo ve el gestor que lo generó. */
export class CodigoActivacionResponseDto {
  /** Identificador del código (UUID). */
  @ApiProperty({ example: '3b241101-e2bb-4255-8caf-4136c566a962' })
  id!: string;

  /** Texto que el gestor entrega al usuario para que complete su alta. */
  @ApiProperty({ example: 'K7MX2QPA' })
  codigo!: string;

  /** Estado en el momento de la consulta. */
  @ApiProperty({ enum: EstadoCodigoActivacion })
  estado!: EstadoCodigoActivacion;

  @ApiProperty({ example: '2026-12-15T10:00:00.000Z' })
  emitidoEn!: string;

  @ApiProperty({ example: '2026-12-22T10:00:00.000Z' })
  caducaEn!: string;

  /** Cuándo se usó para dar de alta a un usuario, o `null` si aún no se usó. */
  @ApiProperty({ type: String, nullable: true, example: null })
  usadoEn!: string | null;
}
