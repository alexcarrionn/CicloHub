import { ApiProperty } from '@nestjs/swagger';

/** Sesión iniciada. */
export class SesionResponseDto {
  /** JWT que se envía en la cabecera `Authorization: Bearer <token>`. */
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIuLi4ifQ.firma' })
  token!: string;
}
