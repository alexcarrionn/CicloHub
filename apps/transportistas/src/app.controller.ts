import { Controller, Get, Header, Render, Req } from '@nestjs/common';
import type { Request } from 'express';
import { crearModeloIdioma } from './idioma';

@Controller()
export class AppController {
  @Get()
  @Header('Vary', 'Accept-Language')
  @Render('inicio')
  inicio(@Req() peticion: Request) {
    return crearModeloIdioma(peticion);
  }
}
