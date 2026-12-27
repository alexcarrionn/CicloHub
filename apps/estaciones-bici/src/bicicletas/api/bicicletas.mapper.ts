import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaResponseDto } from './dto/bici-response.dto';

/** Convierte la bicicleta del dominio en la respuesta de la API. */
export class BiciMapper {
  static aDto(bicicleta: Bicicleta): BicicletaResponseDto {
    // Cogemos las propiedades de la bicicleta y las utilizamos para crear el dto
    const {
      id,
      codigoBicicleta,
      modelo,
      estado,
      fechaAlta,
      fechaBaja,
      motivoBaja,
    } = bicicleta;

    return {
      id: id.value,
      codigoBicicleta,
      modelo,
      estado,
      fechaAlta,
      fechaBaja,
      motivoBaja,
    };
  }
}
