import { Controller, Get, Header, Render, Req } from '@nestjs/common';
import type { Request } from 'express';
import { resolverIdioma, TEXTOS } from './idioma';

@Controller()
export class AppController {
  @Get()
  @Header('Vary', 'Accept-Language')
  @Render('inicio')
  inicio(@Req() peticion: Request) {
    const idioma = resolverIdioma(
      peticion.query.lang,
      peticion.acceptsLanguages('es', 'en'),
    );

    return {
      idioma,
      textos: TEXTOS[idioma],
      esIdiomaEspanol: idioma === 'es',
    };
  }
}
