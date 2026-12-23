import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Response } from 'express';
const PDFDocument = require('pdfkit');
import * as ExcelJS from 'exceljs';
import { Tanque } from '../tanques/entities/tanque.entity';
import { Alerta } from '../alertas/entities/alerta.entity';
import { Zona } from '../zonas/entities/zona.entity';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { Lectura } from '../iot/entities/lectura.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { CalidadAgua } from '../calidad/entities/calidad.entity';
import { Fuga } from '../red/entities/fuga.entity';
import {
  TIPOS_REPORTE, DatosReporte, escribirPDFTipo, escribirExcelTipo
} from './reportes-tipo';

@Injectable()
export class ReportesService {

  constructor(
    @InjectRepository(Tanque)
    private tanqueRepo: Repository<Tanque>,
    @InjectRepository(Alerta)
    private alertaRepo: Repository<Alerta>,
    @InjectRepository(Zona)
    private zonaRepo: Repository<Zona>,
    @InjectRepository(Domicilio)
    private domicilioRepo: Repository<Domicilio>,
    @InjectRepository(Lectura)
    private lecturaRepo: Repository<Lectura>,
    @InjectRepository(Usuario)
    private usuarioRepo: Repository<Usuario>,
    @InjectRepository(CalidadAgua)
    private calidadRepo: Repository<CalidadAgua>,
    @InjectRepository(Fuga)
    private fugaRepo: Repository<Fuga>,
  ) {}

  // ─── REPORTES POR TIPO (datos reales, mismo estilo de siempre) ─────
  async datosReporte(tipoId: string, desde?: string, hasta?: string): Promise<DatosReporte> {
    const tipo = TIPOS_REPORTE.find((t) => t.id === tipoId);
    if (!tipo) throw new BadRequestException(`Tipo de reporte desconocido: ${tipoId}`);
    const fecha = /^\d{4}-\d{2}-\d{2}$/;
    const d1 = desde && fecha.test(desde) ? desde : '';
    const d2 = hasta && fecha.test(hasta) ? hasta : '';
    const enPeriodo = (f?: Date | null) => {
      if (!f) return true;
      const dia = new Date(f).toISOString().slice(0, 10);
      return (!d1 || dia >= d1) && (!d2 || dia <= d2);
    };
    const f = (x?: Date | null) => (x ? new Date(x).toLocaleString('es') : '—');
    const contar = (lista: any[], clave: (x: any) => string) => {
      const m: Record<string, number> = {};
      lista.forEach((x) => { const k = clave(x) || '—'; m[k] = (m[k] || 0) + 1; });
      return Object.entries(m).map(([etiqueta, valor]) => ({ etiqueta, valor }));
    };

    const r: DatosReporte = {
      tipo, generado: new Date().toLocaleString('es'),
      periodo: `${d1 || 'inicio'} a ${d2 || 'hoy'}`,
      resumen: [], columnas: [], filas: [],
    };

    if (tipoId === 'tanques') {
      const t = await this.tanqueRepo.find({ order: { nombre: 'ASC' } });
      r.resumen = [
        { etiqueta: 'Tanques registrados', valor: t.length },
        { etiqueta: 'Creados en el periodo', valor: t.filter((x) => enPeriodo(x.fechaCreacion)).length },
        { etiqueta: 'Principales (reservas)', valor: t.filter((x) => x.tipo === 'principal').length },
        { etiqueta: 'Domiciliarios', valor: t.filter((x) => x.tipo !== 'principal').length },
        { etiqueta: 'En nivel critico (menos de 25 %)', valor: t.filter((x) => x.nivelActual < 25).length },
      ];
      r.columnas = ['Tanque', 'Tipo', 'Zona', 'Nivel %', 'pH', 'Estado', 'Creado'];
      r.filas = t.map((x) => [x.nombre, x.tipo, x.zona, x.nivelActual, x.ph ?? '—', x.estado, f(x.fechaCreacion)]);
    } else if (tipoId === 'calidad') {
      const m = (await this.calidadRepo.find({ order: { fechaMedicion: 'DESC' }, take: 2000 }))
        .filter((x) => enPeriodo(x.fechaMedicion));
      r.resumen = [
        { etiqueta: 'Mediciones en el periodo', valor: m.length },
        ...contar(m, (x) => x.estado).map((x) => ({ etiqueta: `Estado: ${x.etiqueta}`, valor: x.valor })),
      ];
      r.columnas = ['Fecha', 'Tanque', 'Zona', 'pH', 'Turbidez', 'Cloro', 'Temp. C', 'Estado'];
      r.filas = m.map((x) => [f(x.fechaMedicion), x.tanqueNombre, x.zona, x.ph ?? '—',
        x.turbidez ?? '—', x.cloro ?? '—', x.temperatura ?? '—', x.estado ?? '—']);
    } else if (tipoId === 'usuarios') {
      const u = await this.usuarioRepo.find({ order: { fechaRegistro: 'DESC' } });
      r.resumen = [
        { etiqueta: 'Usuarios en total', valor: u.length },
        { etiqueta: 'Registrados en el periodo', valor: u.filter((x) => enPeriodo(x.fechaRegistro)).length },
        { etiqueta: 'Pendientes de aprobacion', valor: u.filter((x) => x.pendienteAprobacion).length },
        ...contar(u, (x) => x.rol).map((x) => ({ etiqueta: `Rol ${x.etiqueta}`, valor: x.valor })),
      ];
      r.columnas = ['Nombre', 'Correo', 'Rol', 'Estado', 'Registro'];
      r.filas = u.map((x) => [`${x.nombre} ${x.apellido}`, x.email, x.rol,
        x.pendienteAprobacion ? 'Pendiente' : (x.activo ? 'Activo' : 'Inactivo'), f(x.fechaRegistro)]);
    } else if (tipoId === 'domicilios') {
      const d = await this.domicilioRepo.find({ order: { fechaRegistro: 'DESC' } });
      r.resumen = [
        { etiqueta: 'Domicilios', valor: d.length },
        { etiqueta: 'Registrados en el periodo', valor: d.filter((x) => enPeriodo(x.fechaRegistro)).length },
        ...contar(d, (x) => x.estado).map((x) => ({ etiqueta: `Estado ${x.etiqueta}`, valor: x.valor })),
        { etiqueta: 'Sin tanque asignado', valor: d.filter((x) => !x.tanqueAsignado).length },
      ];
      r.columnas = ['Cliente', 'Direccion', 'Zona', 'Estado', 'Tanques'];
      r.filas = d.map((x) => [`${x.nombre} ${x.apellido}`, x.direccion, x.zona, x.estado, x.tanqueAsignado || '—']);
    } else if (tipoId === 'alertas') {
      const a = (await this.alertaRepo.find({ order: { fechaCreacion: 'DESC' } }))
        .filter((x) => enPeriodo(x.fechaCreacion));
      r.resumen = [
        { etiqueta: 'Alertas en el periodo', valor: a.length },
        { etiqueta: 'Activas', valor: a.filter((x) => x.estado === 'activa').length },
        { etiqueta: 'Atendidas', valor: a.filter((x) => x.estado === 'atendida').length },
        ...contar(a, (x) => x.categoria).map((x) => ({ etiqueta: `Categoria ${x.etiqueta}`, valor: x.valor })),
      ];
      r.columnas = ['Fecha', 'Tipo', 'Categoria', 'Mensaje', 'Zona', 'Estado'];
      r.filas = a.map((x) => [f(x.fechaCreacion), x.tipo, x.categoria, x.mensaje, x.zona || '—', x.estado]);
    } else {
      const g = (await this.fugaRepo.find({ order: { fechaDeteccion: 'DESC' } }))
        .filter((x) => enPeriodo(x.fechaDeteccion));
      r.resumen = [
        { etiqueta: 'Fugas en el periodo', valor: g.length },
        ...contar(g, (x) => x.estado).map((x) => ({ etiqueta: `Estado ${x.etiqueta}`, valor: x.valor })),
      ];
      r.columnas = ['Fecha', 'Ubicacion', 'Zona', 'Gravedad', 'Estado'];
      r.filas = g.map((x) => [f(x.fechaDeteccion), x.ubicacion || x.descripcion || '—', x.zona || '—', x.severidad, x.estado]);
    }
    return r;
  }

  async generarPDFTipo(res: Response, tipoId: string, desde?: string, hasta?: string): Promise<void> {
    const datos = await this.datosReporte(tipoId, desde, hasta);
    escribirPDFTipo(res, datos, `reporte-${tipoId}-aquamonitor.pdf`);
  }

  async generarExcelTipo(res: Response, tipoId: string, desde?: string, hasta?: string): Promise<void> {
    const datos = await this.datosReporte(tipoId, desde, hasta);
    await escribirExcelTipo(res, datos, `reporte-${tipoId}-aquamonitor.xlsx`);
  }

  // ─── PDF REPORTE GENERAL ───────────────────────────────────────────
  async generarPDFGeneral(res: Response): Promise<void> {
    const tanques = await this.tanqueRepo.find();
    const alertas = await this.alertaRepo.find({ order: { fechaCreacion: 'DESC' }, take: 20 });
    const zonas = await this.zonaRepo.find();
    const domicilios = await this.domicilioRepo.find();

    const doc = new PDFDocument({ margin: 50, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=reporte-aquamonitor.pdf');
    doc.pipe(res);

    // ENCABEZADO
    doc.rect(0, 0, 612, 80).fill('#0d1f35');
    doc.fillColor('#1e90d6').fontSize(24).font('Helvetica-Bold')
      .text('AquaMonitor', 50, 20);
    doc.fillColor('#94b5cc').fontSize(10).font('Helvetica')
      .text('Sistema de Gestion Hidrica — Potosi, Bolivia', 50, 48);
    doc.fillColor('#4a7fa8').fontSize(9)
      .text(`Generado: ${new Date().toLocaleString('es')}`, 400, 48);

    doc.moveDown(3);

    // RESUMEN EJECUTIVO
    doc.fillColor('#1e90d6').fontSize(16).font('Helvetica-Bold')
      .text('Resumen Ejecutivo', 50, 100);
    doc.moveTo(50, 120).lineTo(562, 120).strokeColor('#1e90d6').stroke();

    const nivelPromedio = tanques.length > 0
      ? Math.round(tanques.reduce((acc, t) => acc + t.nivelActual, 0) / tanques.length)
      : 0;
    const alertasActivas = alertas.filter(a => a.estado === 'activa').length;
    const criticos = tanques.filter(t => t.estado === 'critico').length;

    doc.fillColor('#333333').fontSize(10).font('Helvetica');
    const resumen = [
      ['Total de tanques', tanques.length.toString()],
      ['Nivel promedio del sistema', `${nivelPromedio}%`],
      ['Tanques en estado critico', criticos.toString()],
      ['Alertas activas', alertasActivas.toString()],
      ['Total de zonas', zonas.length.toString()],
      ['Total de domicilios', domicilios.length.toString()],
    ];

    let y = 130;
    resumen.forEach(([label, valor]) => {
      doc.fillColor('#555555').text(label, 60, y);
      doc.fillColor('#0d1f35').font('Helvetica-Bold').text(valor, 300, y);
      doc.font('Helvetica');
      y += 20;
    });

    // TABLA TANQUES
    doc.addPage();
    doc.rect(0, 0, 612, 60).fill('#0d1f35');
    doc.fillColor('#1e90d6').fontSize(16).font('Helvetica-Bold')
      .text('Estado de Tanques', 50, 20);

    y = 80;
    // Encabezado tabla
    doc.rect(50, y, 512, 24).fill('#1e90d6');
    doc.fillColor('#ffffff').fontSize(9).font('Helvetica-Bold');
    doc.text('Tanque', 60, y + 8);
    doc.text('Zona', 200, y + 8);
    doc.text('Nivel', 300, y + 8);
    doc.text('Estado', 360, y + 8);
    doc.text('pH', 440, y + 8);
    doc.text('Ultima Lectura', 480, y + 8);

    y += 24;
    tanques.forEach((t, i) => {
      const bg = i % 2 === 0 ? '#f8f9fa' : '#ffffff';
      doc.rect(50, y, 512, 22).fill(bg);
      doc.fillColor('#333333').fontSize(8).font('Helvetica');
      doc.text(t.nombre.substring(0, 25), 60, y + 7);
      doc.text(t.zona, 200, y + 7);

      const nivelColor = t.nivelActual >= 50 ? '#27ae60'
        : t.nivelActual >= 25 ? '#f39c12' : '#e74c3c';
      doc.fillColor(nivelColor).font('Helvetica-Bold')
        .text(`${t.nivelActual}%`, 300, y + 7);

      const estadoColor = t.estado === 'optimo' ? '#27ae60'
        : t.estado === 'minimo' ? '#f39c12' : '#e74c3c';
      doc.fillColor(estadoColor).text(t.estado.toUpperCase(), 360, y + 7);

      doc.fillColor('#333333').font('Helvetica')
        .text(t.ph ? t.ph.toString() : 'N/A', 440, y + 7);
      doc.text(t.ultimaLectura
        ? new Date(t.ultimaLectura).toLocaleString('es')
        : 'Sin lectura', 480, y + 7);
      y += 22;
    });

    // TABLA ZONAS
    doc.addPage();
    doc.rect(0, 0, 612, 60).fill('#0d1f35');
    doc.fillColor('#1e90d6').fontSize(16).font('Helvetica-Bold')
      .text('Estado de Zonas — ISO 24510', 50, 20);

    y = 80;
    doc.rect(50, y, 512, 24).fill('#1e90d6');
    doc.fillColor('#ffffff').fontSize(9).font('Helvetica-Bold');
    doc.text('Zona', 60, y + 8);
    doc.text('Estado', 160, y + 8);
    doc.text('Cobertura', 240, y + 8);
    doc.text('Domicilios', 320, y + 8);
    doc.text('Consumo m3', 400, y + 8);
    doc.text('Poblacion', 490, y + 8);

    y += 24;
    zonas.forEach((z, i) => {
      const bg = i % 2 === 0 ? '#f8f9fa' : '#ffffff';
      doc.rect(50, y, 512, 22).fill(bg);
      doc.fillColor('#333333').fontSize(8).font('Helvetica');
      doc.text(z.nombre, 60, y + 7);

      const estadoColor = z.estado === 'activa' ? '#27ae60'
        : z.estado === 'alerta' ? '#f39c12' : '#e74c3c';
      doc.fillColor(estadoColor).font('Helvetica-Bold')
        .text(z.estado.toUpperCase(), 160, y + 7);

      doc.fillColor('#333333').font('Helvetica')
        .text(`${z.cobertura}%`, 240, y + 7)
        .text(z.totalDomicilios.toString(), 320, y + 7)
        .text(z.consumoMensual.toString(), 400, y + 7)
        .text(z.poblacion.toString(), 490, y + 7);
      y += 22;
    });

    // TABLA ALERTAS
    doc.addPage();
    doc.rect(0, 0, 612, 60).fill('#0d1f35');
    doc.fillColor('#1e90d6').fontSize(16).font('Helvetica-Bold')
      .text('Registro de Alertas — DS 24176', 50, 20);

    y = 80;
    doc.rect(50, y, 512, 24).fill('#1e90d6');
    doc.fillColor('#ffffff').fontSize(9).font('Helvetica-Bold');
    doc.text('Tipo', 60, y + 8);
    doc.text('Categoria', 110, y + 8);
    doc.text('Mensaje', 190, y + 8);
    doc.text('Zona', 390, y + 8);
    doc.text('Estado', 460, y + 8);
    doc.text('Fecha', 510, y + 8);

    y += 24;
    alertas.forEach((a, i) => {
      if (y > 750) {
        doc.addPage();
        y = 50;
      }
      const bg = i % 2 === 0 ? '#f8f9fa' : '#ffffff';
      doc.rect(50, y, 512, 22).fill(bg);

      const tipoColor = a.tipo === 'critico' ? '#e74c3c'
        : a.tipo === 'warning' ? '#f39c12' : '#1e90d6';
      doc.fillColor(tipoColor).fontSize(8).font('Helvetica-Bold')
        .text(a.tipo.toUpperCase(), 60, y + 7);

      doc.fillColor('#333333').font('Helvetica')
        .text(a.categoria, 110, y + 7)
        .text(a.mensaje.substring(0, 35), 190, y + 7)
        .text(a.zona, 390, y + 7)
        .text(a.estado, 460, y + 7)
        .text(new Date(a.fechaCreacion).toLocaleDateString('es'), 510, y + 7);
      y += 22;
    });

    // PIE DE PAGINA
    const totalPages = (doc as any)._pageBuffer?.length || 1;
    doc.fillColor('#4a7fa8').fontSize(8)
      .text('AquaMonitor — Sistema de Gestion Hidrica Potosi, Bolivia', 50, 780);

    doc.end();
  }

  // ─── EXCEL REPORTE COMPLETO ────────────────────────────────────────
  async generarExcelGeneral(res: Response): Promise<void> {
    const tanques = await this.tanqueRepo.find();
    const alertas = await this.alertaRepo.find({ order: { fechaCreacion: 'DESC' } });
    const zonas = await this.zonaRepo.find();
    const domicilios = await this.domicilioRepo.find();
    const lecturas = await this.lecturaRepo.find({
      order: { fechaLectura: 'DESC' }, take: 100
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'AquaMonitor';
    workbook.created = new Date();

    const headerStyle: Partial<ExcelJS.Style> = {
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D1F35' } },
      font: { color: { argb: 'FF1E90D6' }, bold: true, size: 11 },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: {
        bottom: { style: 'medium', color: { argb: 'FF1E90D6' } }
      }
    };

    const rowStyle: Partial<ExcelJS.Style> = {
      alignment: { vertical: 'middle' },
      border: {
        bottom: { style: 'thin', color: { argb: 'FFE0E0E0' } }
      }
    };

    // HOJA TANQUES
    const sheetTanques = workbook.addWorksheet('Tanques', {
      properties: { tabColor: { argb: 'FF1E90D6' } }
    });

    sheetTanques.columns = [
      { header: 'ID', key: 'id', width: 8 },
      { header: 'Nombre', key: 'nombre', width: 30 },
      { header: 'Zona', key: 'zona', width: 15 },
      { header: 'Tipo', key: 'tipo', width: 15 },
      { header: 'Capacidad (L)', key: 'capacidad', width: 15 },
      { header: 'Nivel Actual (%)', key: 'nivelActual', width: 16 },
      { header: 'Estado', key: 'estado', width: 12 },
      { header: 'pH', key: 'ph', width: 10 },
      { header: 'Activo', key: 'activo', width: 10 },
      { header: 'Ultima Lectura', key: 'ultimaLectura', width: 20 },
    ];

    sheetTanques.getRow(1).eachCell(cell => Object.assign(cell, headerStyle));
    sheetTanques.getRow(1).height = 28;

    tanques.forEach((t, i) => {
      const row = sheetTanques.addRow({
        id: t.id,
        nombre: t.nombre,
        zona: t.zona,
        tipo: t.tipo,
        capacidad: t.capacidad,
        nivelActual: t.nivelActual,
        estado: t.estado.toUpperCase(),
        ph: t.ph || 'N/A',
        activo: t.activo ? 'SI' : 'NO',
        ultimaLectura: t.ultimaLectura
          ? new Date(t.ultimaLectura).toLocaleString('es') : 'Sin lectura',
      });
      row.height = 22;
      row.eachCell(cell => Object.assign(cell, rowStyle));

      // Color por estado
      const nivelCell = row.getCell('nivelActual');
      const color = t.nivelActual >= 50 ? 'FF27AE60'
        : t.nivelActual >= 25 ? 'FFF39C12' : 'FFE74C3C';
      nivelCell.font = { color: { argb: color }, bold: true };
    });

    // HOJA ZONAS
    const sheetZonas = workbook.addWorksheet('Zonas', {
      properties: { tabColor: { argb: 'FF9B59B6' } }
    });

    sheetZonas.columns = [
      { header: 'ID', key: 'id', width: 8 },
      { header: 'Nombre', key: 'nombre', width: 20 },
      { header: 'Sector', key: 'sector', width: 15 },
      { header: 'Estado', key: 'estado', width: 12 },
      { header: 'Clasificacion', key: 'clasificacion', width: 15 },
      { header: 'Total Domicilios', key: 'totalDomicilios', width: 16 },
      { header: 'Domicilios Activos', key: 'domiciliosActivos', width: 18 },
      { header: 'Cobertura (%)', key: 'cobertura', width: 14 },
      { header: 'Consumo Mensual (m3)', key: 'consumoMensual', width: 20 },
      { header: 'Poblacion', key: 'poblacion', width: 12 },
      { header: 'Nivel Promedio (%)', key: 'nivelPromedio', width: 18 },
    ];

    sheetZonas.getRow(1).eachCell(cell => Object.assign(cell, headerStyle));
    sheetZonas.getRow(1).height = 28;

    zonas.forEach(z => {
      const row = sheetZonas.addRow({
        id: z.id,
        nombre: z.nombre,
        sector: z.sector,
        estado: z.estado.toUpperCase(),
        clasificacion: z.clasificacion,
        totalDomicilios: z.totalDomicilios,
        domiciliosActivos: z.domiciliosActivos,
        cobertura: z.cobertura,
        consumoMensual: z.consumoMensual,
        poblacion: z.poblacion,
        nivelPromedio: z.nivelPromedio,
      });
      row.height = 22;
      row.eachCell(cell => Object.assign(cell, rowStyle));
    });

    // HOJA ALERTAS
    const sheetAlertas = workbook.addWorksheet('Alertas', {
      properties: { tabColor: { argb: 'FFE74C3C' } }
    });

    sheetAlertas.columns = [
      { header: 'ID', key: 'id', width: 8 },
      { header: 'Tipo', key: 'tipo', width: 12 },
      { header: 'Categoria', key: 'categoria', width: 15 },
      { header: 'Mensaje', key: 'mensaje', width: 40 },
      { header: 'Zona', key: 'zona', width: 15 },
      { header: 'Tanque', key: 'tanque', width: 25 },
      { header: 'Estado', key: 'estado', width: 12 },
      { header: 'Valor Detectado', key: 'valorDetectado', width: 16 },
      { header: 'Umbral', key: 'umbralConfigurado', width: 12 },
      { header: 'Atendida Por', key: 'atendidaPor', width: 18 },
      { header: 'Fecha Creacion', key: 'fechaCreacion', width: 20 },
      { header: 'Fecha Atendida', key: 'fechaAtendida', width: 20 },
    ];

    sheetAlertas.getRow(1).eachCell(cell => Object.assign(cell, headerStyle));
    sheetAlertas.getRow(1).height = 28;

    alertas.forEach(a => {
      const row = sheetAlertas.addRow({
        id: a.id,
        tipo: a.tipo.toUpperCase(),
        categoria: a.categoria,
        mensaje: a.mensaje,
        zona: a.zona,
        tanque: a.tanque,
        estado: a.estado,
        valorDetectado: a.valorDetectado || 'N/A',
        umbralConfigurado: a.umbralConfigurado || 'N/A',
        atendidaPor: a.atendidaPor || 'Pendiente',
        fechaCreacion: new Date(a.fechaCreacion).toLocaleString('es'),
        fechaAtendida: a.fechaAtendida
          ? new Date(a.fechaAtendida).toLocaleString('es') : 'N/A',
      });
      row.height = 22;
      row.eachCell(cell => Object.assign(cell, rowStyle));

      const tipoCell = row.getCell('tipo');
      const color = a.tipo === 'critico' ? 'FFE74C3C'
        : a.tipo === 'warning' ? 'FFF39C12' : 'FF1E90D6';
      tipoCell.font = { color: { argb: color }, bold: true };
    });

    // HOJA DOMICILIOS
    const sheetDomicilios = workbook.addWorksheet('Domicilios', {
      properties: { tabColor: { argb: 'FF27AE60' } }
    });

    sheetDomicilios.columns = [
      { header: 'ID', key: 'id', width: 8 },
      { header: 'Nombre', key: 'nombre', width: 20 },
      { header: 'Apellido', key: 'apellido', width: 20 },
      { header: 'CI', key: 'ci', width: 12 },
      { header: 'Telefono', key: 'telefono', width: 14 },
      { header: 'Email', key: 'email', width: 25 },
      { header: 'Zona', key: 'zona', width: 15 },
      { header: 'Direccion', key: 'direccion', width: 30 },
      { header: 'Estado', key: 'estado', width: 12 },
      { header: 'Tanque Asignado', key: 'tanqueAsignado', width: 25 },
      { header: 'Fecha Registro', key: 'fechaRegistro', width: 18 },
      { header: 'Fecha Instalacion', key: 'fechaInstalacion', width: 18 },
    ];

    sheetDomicilios.getRow(1).eachCell(cell => Object.assign(cell, headerStyle));
    sheetDomicilios.getRow(1).height = 28;

    domicilios.forEach(d => {
      const row = sheetDomicilios.addRow({
        id: d.id,
        nombre: d.nombre,
        apellido: d.apellido,
        ci: d.ci,
        telefono: d.telefono || 'N/A',
        email: d.email,
        zona: d.zona,
        direccion: d.direccion,
        estado: d.estado.toUpperCase(),
        tanqueAsignado: d.tanqueAsignado || 'Sin asignar',
        fechaRegistro: new Date(d.fechaRegistro).toLocaleDateString('es'),
        fechaInstalacion: d.fechaInstalacion
          ? new Date(d.fechaInstalacion).toLocaleDateString('es') : 'N/A',
      });
      row.height = 22;
      row.eachCell(cell => Object.assign(cell, rowStyle));
    });

    // HOJA LECTURAS IoT
    const sheetLecturas = workbook.addWorksheet('Lecturas IoT', {
      properties: { tabColor: { argb: 'FFF39C12' } }
    });

    sheetLecturas.columns = [
      { header: 'ID', key: 'id', width: 8 },
      { header: 'Tanque', key: 'tanqueNombre', width: 25 },
      { header: 'Zona', key: 'zona', width: 15 },
      { header: 'Tipo', key: 'tipo', width: 12 },
      { header: 'Valor', key: 'valor', width: 12 },
      { header: 'Unidad', key: 'unidad', width: 10 },
      { header: 'Dispositivo', key: 'dispositivoId', width: 20 },
      { header: 'Fecha Lectura', key: 'fechaLectura', width: 20 },
    ];

    sheetLecturas.getRow(1).eachCell(cell => Object.assign(cell, headerStyle));
    sheetLecturas.getRow(1).height = 28;

    lecturas.forEach(l => {
      const row = sheetLecturas.addRow({
        id: l.id,
        tanqueNombre: l.tanqueNombre,
        zona: l.zona,
        tipo: l.tipo,
        valor: l.valor,
        unidad: l.unidad || '',
        dispositivoId: l.dispositivoId || 'N/A',
        fechaLectura: new Date(l.fechaLectura).toLocaleString('es'),
      });
      row.height = 22;
      row.eachCell(cell => Object.assign(cell, rowStyle));
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename=reporte-aquamonitor.xlsx'
    );

    await workbook.xlsx.write(res);
    res.end();
  }

  // ─── PDF REPORTE DE CALIDAD ────────────────────────────────────────
  async generarPDFCalidad(res: Response): Promise<void> {
    const tanques = await this.tanqueRepo.find();
    const lecturasPH = await this.lecturaRepo.find({
      where: { tipo: 'ph' as any },
      order: { fechaLectura: 'DESC' },
      take: 50,
    });

    const doc = new PDFDocument({ margin: 50, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename=reporte-calidad-agua.pdf'
    );
    doc.pipe(res);

    // ENCABEZADO
    doc.rect(0, 0, 612, 80).fill('#0d1f35');
    doc.fillColor('#27ae60').fontSize(22).font('Helvetica-Bold')
      .text('Reporte de Calidad del Agua', 50, 18);
    doc.fillColor('#94b5cc').fontSize(10).font('Helvetica')
      .text('DS 24176 — ISO 24512 — Potosi, Bolivia', 50, 46);
    doc.fillColor('#4a7fa8').fontSize(9)
      .text(`Generado: ${new Date().toLocaleString('es')}`, 400, 46);

    doc.moveDown(3);

    // ESTADO DE pH POR TANQUE
    doc.fillColor('#27ae60').fontSize(14).font('Helvetica-Bold')
      .text('Estado de pH por Tanque — DS 24176 (Rango: 6.5 - 8.5)', 50, 100);
    doc.moveTo(50, 118).lineTo(562, 118).strokeColor('#27ae60').stroke();

    let y = 130;
    tanques.forEach(t => {
      const phOk = t.ph && t.ph >= 6.5 && t.ph <= 8.5;
      const phColor = phOk ? '#27ae60' : '#e74c3c';
      const phEstado = !t.ph ? 'Sin lectura' : phOk ? 'DENTRO DEL RANGO' : 'FUERA DEL RANGO';

      doc.rect(50, y, 512, 30).fill(phOk ? '#f0fff4' : '#fff5f5');
      doc.fillColor('#333333').fontSize(10).font('Helvetica-Bold')
        .text(t.nombre, 60, y + 8);
      doc.font('Helvetica').fillColor('#555555')
        .text(`pH: ${t.ph || 'N/A'}`, 300, y + 8);
      doc.fillColor(phColor).font('Helvetica-Bold')
        .text(phEstado, 380, y + 8);
      y += 35;
    });

    // NORMATIVA DS 24176
    doc.addPage();
    doc.rect(0, 0, 612, 60).fill('#0d1f35');
    doc.fillColor('#27ae60').fontSize(16).font('Helvetica-Bold')
      .text('Parametros DS 24176 — Bolivia', 50, 20);

    y = 80;
    const parametros = [
      { nombre: 'pH del agua potable', rango: '6.5 a 8.5', unidad: 'pH', norma: 'Anexo A.1' },
      { nombre: 'Turbidez maxima', rango: 'Menor a 5', unidad: 'NTU', norma: 'Anexo A.2' },
      { nombre: 'Cloro residual libre', rango: '0.2 a 1.0', unidad: 'mg/L', norma: 'Anexo A.3' },
      { nombre: 'Temperatura maxima', rango: 'Menor a 30', unidad: '°C', norma: 'Anexo A.4' },
      { nombre: 'Coliformes totales', rango: 'Ausencia', unidad: 'UFC/100mL', norma: 'Anexo B.1' },
    ];

    doc.rect(50, y, 512, 24).fill('#27ae60');
    doc.fillColor('#ffffff').fontSize(9).font('Helvetica-Bold');
    doc.text('Parametro', 60, y + 8);
    doc.text('Rango Permitido', 250, y + 8);
    doc.text('Unidad', 370, y + 8);
    doc.text('Referencia', 460, y + 8);
    y += 24;

    parametros.forEach((p, i) => {
      const bg = i % 2 === 0 ? '#f8f9fa' : '#ffffff';
      doc.rect(50, y, 512, 22).fill(bg);
      doc.fillColor('#333333').fontSize(9).font('Helvetica')
        .text(p.nombre, 60, y + 7)
        .text(p.rango, 250, y + 7)
        .text(p.unidad, 370, y + 7)
        .text(p.norma, 460, y + 7);
      y += 22;
    });

    doc.end();
  }

  // ─── EXCEL REPORTE ALERTAS ─────────────────────────────────────────
  async generarExcelAlertas(res: Response): Promise<void> {
    const alertas = await this.alertaRepo.find({
      order: { fechaCreacion: 'DESC' }
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'AquaMonitor';

    const sheet = workbook.addWorksheet('Alertas', {
      properties: { tabColor: { argb: 'FFE74C3C' } }
    });

    sheet.columns = [
      { header: 'ID', key: 'id', width: 8 },
      { header: 'Tipo', key: 'tipo', width: 12 },
      { header: 'Categoria', key: 'categoria', width: 15 },
      { header: 'Mensaje', key: 'mensaje', width: 45 },
      { header: 'Detalle', key: 'detalle', width: 40 },
      { header: 'Zona', key: 'zona', width: 15 },
      { header: 'Tanque', key: 'tanque', width: 25 },
      { header: 'Estado', key: 'estado', width: 12 },
      { header: 'Valor Detectado', key: 'valorDetectado', width: 16 },
      { header: 'Umbral', key: 'umbralConfigurado', width: 12 },
      { header: 'Atendida Por', key: 'atendidaPor', width: 18 },
      { header: 'Fecha Creacion', key: 'fechaCreacion', width: 22 },
    ];

    const headerStyle: Partial<ExcelJS.Style> = {
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE74C3C' } },
      font: { color: { argb: 'FFFFFFFF' }, bold: true, size: 11 },
      alignment: { horizontal: 'center', vertical: 'middle' },
    };

    sheet.getRow(1).eachCell(cell => Object.assign(cell, headerStyle));
    sheet.getRow(1).height = 28;

    alertas.forEach(a => {
      const row = sheet.addRow({
        id: a.id,
        tipo: a.tipo.toUpperCase(),
        categoria: a.categoria,
        mensaje: a.mensaje,
        detalle: a.detalle || '',
        zona: a.zona,
        tanque: a.tanque,
        estado: a.estado,
        valorDetectado: a.valorDetectado || 'N/A',
        umbralConfigurado: a.umbralConfigurado || 'N/A',
        atendidaPor: a.atendidaPor || 'Pendiente',
        fechaCreacion: new Date(a.fechaCreacion).toLocaleString('es'),
      });
      row.height = 22;
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename=alertas-aquamonitor.xlsx'
    );

    await workbook.xlsx.write(res);
    res.end();
  }
}