import { Controller, Get, Header, Render, Req } from '@nestjs/common';
import type { Request } from 'express';
import { crearModeloIdioma } from '../../idioma';

/** Acceso del transportista a la aplicación. */
@Controller()
export class AutenticacionController {
  @Get('login')
  @Header('Vary', 'Accept-Language')
  @Render('login')
  mostrarLogin(@Req() peticion: Request) {
    const modelo = crearModeloIdioma(peticion);
    return {
      ...modelo,
      titulo: modelo.textos.iniciarSesion,
      esVistaAcceso: true,
      cuentaCreada: peticion.query.registrado === '1',
    };
  }
}
