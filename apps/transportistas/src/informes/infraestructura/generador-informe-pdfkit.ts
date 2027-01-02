import { Injectable } from '@nestjs/common';
import type { Readable } from 'node:stream';
import PDFDocument from 'pdfkit';
import type { Idioma } from '../../idioma';
import { GeneradorInformePdf } from '../aplicacion/generador-informe-pdf';
import {
  InformeTransportista,
  ZONA_HORARIA_INFORME,
} from '../dominio/informe-transportista';
import { GraficasInforme } from './graficas-informe';
import { TEXTOS_INFORME, TextosInforme } from './textos-informe';

const MARGEN = 50;
/** Ancho útil de un A4 (595 pt) menos los márgenes. */
const ANCHO_UTIL = 595 - 2 * MARGEN;
const ALTO_IMAGEN_GRAFICA = 240;
const TAMANO_TITULO = 20;
const TAMANO_APARTADO = 14;
const TAMANO_TEXTO = 11;

const LOCALE: Readonly<Record<Idioma, string>> = { es: 'es-ES', en: 'en-GB' };

interface GraficasDelInforme {
  readonly resumen: Buffer;
  readonly trasladosPorMes?: Buffer;
}

/**
 * Crea el PDF del informe con PDFKit (sesión 11). Primero dibuja las
 * gráficas, que son asíncronas, y después escribe el documento de una vez y
 * llama a `doc.end()` antes de devolverlo.
 */
@Injectable()
export class GeneradorInformePdfKit extends GeneradorInformePdf {
  constructor(private readonly graficas: GraficasInforme) {
    super();
  }

  async generar(
    informe: InformeTransportista,
    idioma: Idioma,
  ): Promise<Readable> {
    const textos = TEXTOS_INFORME[idioma];
    const graficas = await this.dibujarGraficas(informe, textos);

    const doc = new PDFDocument({
      size: 'A4',
      margin: MARGEN,
      info: {
        Title: textos.titulo,
        Author: 'CicloHub',
        Subject: informe.transportista.nombre,
        CreationDate: informe.generadoEn,
      },
    });

    this.escribirCabecera(doc, informe, textos, idioma);
    this.escribirResumen(doc, informe, textos, graficas.resumen);
    this.escribirEstacionesInscritas(doc, informe, textos);
    this.escribirLista(
      doc,
      textos.bicisEnTransito,
      informe.bicisEnTransito,
      textos,
    );
    this.escribirTrasladosPorMes(doc, informe, textos, graficas);

    doc.end();
    return doc;
  }

  private async dibujarGraficas(
    informe: InformeTransportista,
    textos: TextosInforme,
  ): Promise<GraficasDelInforme> {
    const resumen = await this.graficas.barras({
      titulo: textos.resumen,
      etiquetas: [
        textos.estacionesInscritas,
        textos.bicisEnTransito,
        textos.trasladosHechos,
      ],
      valores: [
        informe.estacionesInscritas.length,
        informe.bicisEnTransito.length,
        informe.totalTraslados,
      ],
    });
    const meses = informe.trasladosPorMes;
    if (meses.length === 0) {
      return { resumen };
    }
    const trasladosPorMes = await this.graficas.barras({
      titulo: textos.trasladosPorMes,
      etiquetas: meses.map((m) => m.mes),
      valores: meses.map((m) => m.total),
    });
    return { resumen, trasladosPorMes };
  }

  private escribirCabecera(
    doc: PDFKit.PDFDocument,
    informe: InformeTransportista,
    textos: TextosInforme,
    idioma: Idioma,
  ): void {
    // Fecha y hora por separado: el texto que las une («a las», «at», «,»)
    // cambia entre versiones de Node (ICU) y el informe saldría distinto.
    const fecha = new Intl.DateTimeFormat(LOCALE[idioma], {
      dateStyle: 'long',
      timeZone: ZONA_HORARIA_INFORME,
    }).format(informe.generadoEn);
    const hora = new Intl.DateTimeFormat(LOCALE[idioma], {
      timeStyle: 'short',
      timeZone: ZONA_HORARIA_INFORME,
    }).format(informe.generadoEn);

    doc.fontSize(TAMANO_TITULO).text(textos.titulo);
    doc.moveDown(0.5);
    doc
      .fontSize(TAMANO_TEXTO)
      .text(`${textos.transportista}: ${informe.transportista.nombre}`)
      .text(`${textos.generadoEl}: ${fecha}, ${hora}`);
  }

  private escribirResumen(
    doc: PDFKit.PDFDocument,
    informe: InformeTransportista,
    textos: TextosInforme,
    grafica: Buffer,
  ): void {
    this.escribirApartado(doc, textos.resumen);
    doc.table({
      data: [
        [textos.concepto, textos.total],
        [
          textos.estacionesInscritas,
          String(informe.estacionesInscritas.length),
        ],
        [textos.bicisEnTransito, String(informe.bicisEnTransito.length)],
        [textos.trasladosHechos, String(informe.totalTraslados)],
      ],
    });
    this.insertarGrafica(doc, grafica);
  }

  /**
   * Tabla con los datos de cada estación inscrita. Si CicloHub no ha
   * respondido, la lista de identificadores y un aviso.
   */
  private escribirEstacionesInscritas(
    doc: PDFKit.PDFDocument,
    informe: InformeTransportista,
    textos: TextosInforme,
  ): void {
    if (!informe.conDatosDeEstaciones) {
      this.escribirLista(
        doc,
        textos.estacionesInscritas,
        informe.estacionesInscritas,
        textos,
      );
      if (informe.estacionesInscritas.length > 0) {
        doc.moveDown(0.3).text(textos.estacionesSinDatos);
      }
      return;
    }
    this.escribirApartado(doc, textos.estacionesInscritas);
    const estaciones = informe.detalleEstacionesInscritas;
    if (estaciones.length === 0) {
      doc.text(textos.ninguna);
      return;
    }
    doc.table({
      data: [
        [
          textos.direccion,
          textos.codigoPostal,
          textos.anclajes,
          textos.huecosLibres,
        ],
        ...estaciones.map(({ id, datos }) =>
          datos === null
            ? [id, textos.estacionNoEncontrada, '', '']
            : [
                datos.nombre,
                datos.codigoPostal,
                String(datos.capacidad),
                datos.tieneHuecosLibres ? textos.si : textos.no,
              ],
        ),
      ],
    });
  }

  private escribirLista(
    doc: PDFKit.PDFDocument,
    titulo: string,
    elementos: readonly string[],
    textos: TextosInforme,
  ): void {
    this.escribirApartado(doc, titulo);
    if (elementos.length === 0) {
      doc.text(textos.ninguna);
      return;
    }
    doc.list([...elementos]);
  }

  private escribirTrasladosPorMes(
    doc: PDFKit.PDFDocument,
    informe: InformeTransportista,
    textos: TextosInforme,
    graficas: GraficasDelInforme,
  ): void {
    this.escribirApartado(doc, textos.trasladosPorMes);
    if (!graficas.trasladosPorMes) {
      doc.text(textos.sinTraslados);
      return;
    }
    doc.table({
      data: [
        [textos.mes, textos.total],
        ...informe.trasladosPorMes.map((m) => [m.mes, String(m.total)]),
      ],
    });
    this.insertarGrafica(doc, graficas.trasladosPorMes);
  }

  private escribirApartado(doc: PDFKit.PDFDocument, titulo: string): void {
    doc.moveDown();
    doc.fontSize(TAMANO_APARTADO).text(titulo);
    doc.moveDown(0.3);
    doc.fontSize(TAMANO_TEXTO);
  }

  private insertarGrafica(doc: PDFKit.PDFDocument, grafica: Buffer): void {
    // Si la gráfica no cabe en lo que queda de página, pasa a la siguiente.
    if (doc.y + ALTO_IMAGEN_GRAFICA > doc.page.height - MARGEN) {
      doc.addPage();
    }
    doc.moveDown(0.5);
    // Sin x ni y, PDFKit la coloca donde va el texto y baja el cursor.
    doc.image(grafica, { fit: [ANCHO_UTIL, ALTO_IMAGEN_GRAFICA] });
  }
}
