import type {
  DatosGraficas,
  OcupacionEstaciones,
} from '../dominio/datos-graficas';

export interface TrasladoMesResponseDto {
  readonly mes: string;
  readonly total: number;
}

export interface OcupacionResponseDto {
  readonly bicicletas: number;
  readonly huecosLibres: number;
}

/** Datos de las gráficas tal como los recibe el navegador. */
export interface DatosGraficasResponseDto {
  readonly trasladosPorMes: readonly TrasladoMesResponseDto[];
  readonly ocupacion: OcupacionResponseDto | null;
}

export function aDatosGraficasResponseDto(
  datos: DatosGraficas,
): DatosGraficasResponseDto {
  const ocupacion: OcupacionEstaciones | null = datos.ocupacion;
  return {
    trasladosPorMes: datos.trasladosPorMes.map(({ mes, total }) => ({
      mes,
      total,
    })),
    ocupacion:
      ocupacion === null
        ? null
        : {
            bicicletas: ocupacion.bicicletas,
            huecosLibres: ocupacion.huecosLibres,
          },
  };
}
