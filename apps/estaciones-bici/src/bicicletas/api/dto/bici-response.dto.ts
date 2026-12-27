import { ApiProperty } from '@nestjs/swagger';
import { EstadoBici } from '../../dominio/estado-bici';

/** Bicicleta, tal como la devuelve la API. */
export class BicicletaResponseDto {
  @ApiProperty({ example: '3b241101-e2bb-4255-8caf-4136c566a962' })
  id!: string;

  /** Código único que le pone el sistema. */
  @ApiProperty({ example: 'BICI-3B241101E2BB' })
  codigoBicicleta!: string;

  @ApiProperty({ example: 'Urbana 3' })
  modelo!: string;

  @ApiProperty({ enum: EstadoBici, example: EstadoBici.DISPONIBLE })
  estado!: EstadoBici;

  /** La pone el sistema al dar de alta la bicicleta. */
  @ApiProperty({ example: '2026-12-17T10:00:00.000Z' })
  fechaAlta!: Date;

  /** Cuándo la dio de baja el gestor, o `null` si no está de baja. */
  @ApiProperty({ type: Date, nullable: true, example: null })
  fechaBaja!: Date | null;

  /** Por qué se dio de baja, o `null` si no está de baja. */
  @ApiProperty({ type: String, nullable: true, example: null })
  motivoBaja!: string | null;
}
