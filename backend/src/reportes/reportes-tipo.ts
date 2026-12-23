import type { Response } from 'express';
const PDFDocument = require('pdfkit');
import * as ExcelJS from 'exceljs';

export interface TipoReporte {
  id: string;
  nombre: string;
  color: string;
}

export interface DatosReporte {
  tipo: TipoReporte;
  periodo: string;
  generado: string;
  resumen: { etiqueta: string; valor: string | number }[];
  columnas: string[];
  filas: (string | number)[][];
}

export const TIPOS_REPORTE: TipoReporte[] = [
  { id: 'tanques', nombre: 'Tanques y niveles', color: '#1e90d6' },
  { id: 'calidad', nombre: 'Calidad del agua', color: '#27ae60' },
  { id: 'usuarios', nombre: 'Usuarios y registros', color: '#f39c12' },
  { id: 'domicilios', nombre: 'Domicilios e instalaciones', color: '#9b59b6' },
  { id: 'alertas', nombre: 'Alertas y notificaciones', color: '#e74c3c' },
  { id: 'fugas', nombre: 'Fugas y reparaciones', color: '#16a085' },
];

const NAVY = '#0d1f35';

/**
 * PDF con el mismo estilo de los reportes de siempre: banda azul oscuro con el
 * nombre del sistema, resumen, y tabla con encabezado de color y filas rayadas.
 * El color del encabezado de tabla identifica el tipo de reporte.
 */
export function escribirPDFTipo(res: Response, d: DatosReporte, nombreArchivo: string): void {
  const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=${nombreArchivo}`);
  doc.pipe(res);

  const ancho = 495; // area util A4 con margen 50
  const color = d.tipo.color;

  // CARATULA / ENCABEZADO
  doc.rect(0, 0, 595, 96).fill(NAVY);
  doc.rect(0, 96, 595, 5).fill(color);
  doc.fillColor('#1e90d6').fontSize(24).font('Helvetica-Bold').text('AquaMonitor', 50, 20);
  doc.fillColor('#ffffff').fontSize(13).font('Helvetica-Bold').text(d.tipo.nombre, 50, 52);
  doc.fillColor('#94b5cc').fontSize(9).font('Helvetica')
    .text(`Periodo: ${d.periodo}`, 50, 74)
    .text(`Generado: ${d.generado}`, 330, 74, { width: 215, align: 'right' });

  // RESUMEN
  let y = 122;
  doc.fillColor(color).fontSize(15).font('Helvetica-Bold').text('Resumen', 50, y);
  doc.moveTo(50, y + 22).lineTo(545, y + 22).strokeColor(color).stroke();
  y += 32;
  doc.fontSize(10);
  d.resumen.forEach((r) => {
    doc.fillColor('#555555').font('Helvetica').text(r.etiqueta, 60, y, { width: 260 });
    doc.fillColor(NAVY).font('Helvetica-Bold').text(String(r.valor), 330, y, { width: 200 });
    y += 18;
  });

  // TABLA
  y += 12;
  const n = Math.max(d.columnas.length, 1);
  const w = ancho / n;
  const encabezado = () => {
    doc.rect(50, y, ancho, 24).fill(color);
    doc.fillColor('#ffffff').fontSize(8).font('Helvetica-Bold');
    d.columnas.forEach((c, i) => doc.text(c, 56 + i * w, y + 8, { width: w - 8, lineBreak: false, ellipsis: true }));
    y += 24;
  };
  if (y > 700) { doc.addPage(); y = 50; }
  encabezado();

  if (!d.filas.length) {
    doc.fillColor('#555555').fontSize(9).font('Helvetica').text('Sin registros en este periodo.', 56, y + 8);
  }
  d.filas.forEach((fila, i) => {
    if (y > 735) { doc.addPage(); y = 50; encabezado(); }
    doc.rect(50, y, ancho, 22).fill(i % 2 === 0 ? '#f8f9fa' : '#ffffff');
    doc.fillColor('#333333').fontSize(7.5).font('Helvetica');
    fila.forEach((c, k) => doc.text(String(c ?? ''), 56 + k * w, y + 7, { width: w - 8, lineBreak: false, ellipsis: true }));
    y += 22;
  });

  // PIE DE PAGINA en todas las hojas
  const rango = doc.bufferedPageRange();
  for (let p = 0; p < rango.count; p++) {
    doc.switchToPage(rango.start + p);
    doc.fillColor('#4a7fa8').fontSize(8).font('Helvetica')
      .text(`AquaMonitor — Sistema de Gestion Hidrica Potosi, Bolivia   ·   Pagina ${p + 1} de ${rango.count}`,
        50, 782, { width: 495, align: "center", lineBreak: false });
  }
  doc.end();
}

/**
 * Excel con caratula (hoja "Caratula": titulo, periodo y resumen) y hoja "Datos"
 * con el encabezado azul oscuro de siempre.
 */
export async function escribirExcelTipo(res: Response, d: DatosReporte, nombreArchivo: string): Promise<void> {
  const argb = (hex: string) => 'FF' + hex.replace('#', '').toUpperCase();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'AquaMonitor';
  wb.created = new Date();

  // --- Caratula
  const car = wb.addWorksheet('Caratula', { properties: { tabColor: { argb: argb(d.tipo.color) } } });
  car.columns = [{ width: 38 }, { width: 28 }];
  car.mergeCells('A1:B1');
  car.getCell('A1').value = 'AquaMonitor';
  car.getCell('A1').font = { name: 'Calibri', size: 22, bold: true, color: { argb: 'FF1E90D6' } };
  car.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(NAVY) } };
  car.getCell('A1').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  car.getRow(1).height = 40;
  car.mergeCells('A2:B2');
  car.getCell('A2').value = d.tipo.nombre;
  car.getCell('A2').font = { size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  car.getCell('A2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(d.tipo.color) } };
  car.getCell('A2').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  car.getRow(2).height = 28;
  car.getCell('A4').value = 'Periodo';       car.getCell('B4').value = d.periodo;
  car.getCell('A5').value = 'Generado';      car.getCell('B5').value = d.generado;
  car.getCell('A6').value = 'Sistema';       car.getCell('B6').value = 'Sistema de Gestion Hidrica — Potosi, Bolivia';
  ['A4', 'A5', 'A6'].forEach((c) => (car.getCell(c).font = { bold: true, color: { argb: 'FF555555' } }));
  car.getCell('A8').value = 'Resumen';
  car.getCell('A8').font = { size: 13, bold: true, color: { argb: argb(d.tipo.color) } };
  d.resumen.forEach((r, i) => {
    const fila = 9 + i;
    car.getCell(`A${fila}`).value = r.etiqueta;
    car.getCell(`B${fila}`).value = r.valor;
    car.getCell(`B${fila}`).font = { bold: true, color: { argb: argb(NAVY) } };
    car.getCell(`B${fila}`).alignment = { horizontal: 'left' };
    car.getRow(fila).border = { bottom: { style: 'thin', color: { argb: 'FFE0E0E0' } } };
  });

  // --- Datos
  const hoja = wb.addWorksheet('Datos', { properties: { tabColor: { argb: argb(d.tipo.color) } } });
  hoja.columns = d.columnas.map((c, i) => {
    const largo = Math.max(c.length, ...d.filas.slice(0, 200).map((f) => String(f[i] ?? '').length));
    return { header: c, key: `c${i}`, width: Math.min(Math.max(largo + 3, 12), 48) };
  });
  hoja.getRow(1).eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(NAVY) } };
    cell.font = { color: { argb: 'FF1E90D6' }, bold: true, size: 11 };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = { bottom: { style: 'medium', color: { argb: argb(d.tipo.color) } } };
  });
  hoja.getRow(1).height = 28;
  d.filas.forEach((f, i) => {
    const row = hoja.addRow(Object.fromEntries(f.map((v, k) => [`c${k}`, v])));
    row.height = 22;
    row.alignment = { vertical: 'middle' };
    row.border = { bottom: { style: 'thin', color: { argb: 'FFE0E0E0' } } };
    if (i % 2 === 0) row.eachCell((c) => (c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8F9FA' } }));
  });
  hoja.views = [{ state: 'frozen', ySplit: 1 }];

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename=${nombreArchivo}`);
  await wb.xlsx.write(res);
  res.end();
}
