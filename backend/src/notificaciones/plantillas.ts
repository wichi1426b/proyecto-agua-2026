import { Parametro } from '../cliente/evaluar-agua';
import { TipoAviso } from './reglas';

export interface DatosAviso {
  nombre: string;
  tanque: string;
  zona: string;
  motivo: string;
  fechaMedicion: Date;
  parametros: Parametro[];
}

const escapar = (t: string) =>
  String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

const TITULOS: Record<TipoAviso, { asunto: string; titulo: string; color: string; consejo: string }> = {
  no_consumible: {
    asunto: 'AquaMonitor: el agua de tu zona NO es consumible',
    titulo: 'El agua no es consumible',
    color: '#c0392b',
    consejo:
      'No la bebas ni la uses para cocinar hasta recibir un nuevo aviso. Usa agua embotellada. ' +
      'Hervirla no corrige todos los problemas (por ejemplo, el pH o la contaminacion quimica).',
  },
  precaucion: {
    asunto: 'AquaMonitor: consume el agua con precaucion',
    titulo: 'Consume el agua con precaucion',
    color: '#d68910',
    consejo:
      'Antes de beberla, hierve el agua al menos 3 minutos (en Potosi, por la altura, el agua hierve a menor temperatura).',
  },
  recuperada: {
    asunto: 'AquaMonitor: el agua de tu zona vuelve a ser consumible',
    titulo: 'El agua vuelve a ser consumible',
    color: '#1e8449',
    consejo: 'Las ultimas mediciones cumplen la norma. Puedes volver a usar el agua con normalidad.',
  },
};

export function plantillaAviso(tipo: TipoAviso, d: DatosAviso) {
  const t = TITULOS[tipo];
  const fecha = d.fechaMedicion.toLocaleString('es-BO', { timeZone: 'America/La_Paz' });

  const filas = d.parametros.map((p) => {
    const medido = p.valor === null ? 'No medido' : `${p.valor} ${p.unidad}`.trim();
    const estado = p.cumple === null ? '-' : p.cumple ? 'Cumple' : 'No cumple';
    return { nombre: p.nombre, medido, rango: p.rango, estado, malo: p.cumple === false };
  });

  const texto = [
    `Hola ${d.nombre},`,
    '',
    `${t.titulo}. Tanque: ${d.tanque} (${d.zona}).`,
    d.motivo,
    `Ultima medicion: ${fecha}`,
    '',
    ...filas.map((f) => `- ${f.nombre}: ${f.medido} (norma: ${f.rango}) ${f.estado}`),
    '',
    t.consejo,
    '',
    'Es un aviso automatico basado en las mediciones registradas en AquaMonitor.',
    'Puedes desactivar estos correos en el menu Notificaciones de tu cuenta.',
  ].join('\n');

  const tabla = filas.map((f) =>
    `<tr><td style="padding:6px 10px;border-bottom:1px solid #ddd">${escapar(f.nombre)}</td>` +
    `<td style="padding:6px 10px;border-bottom:1px solid #ddd">${escapar(f.medido)}</td>` +
    `<td style="padding:6px 10px;border-bottom:1px solid #ddd">${escapar(f.rango)}</td>` +
    `<td style="padding:6px 10px;border-bottom:1px solid #ddd;color:${f.malo ? '#c0392b' : '#1e8449'}">${escapar(f.estado)}</td></tr>`,
  ).join('');

  const html =
    `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#222">` +
    `<div style="background:${t.color};color:#fff;padding:16px 20px;border-radius:8px 8px 0 0"><h2 style="margin:0">${escapar(t.titulo)}</h2></div>` +
    `<div style="border:1px solid #ddd;border-top:0;padding:20px;border-radius:0 0 8px 8px">` +
    `<p>Hola ${escapar(d.nombre)},</p>` +
    `<p><b>${escapar(d.tanque)}</b> (${escapar(d.zona)}). ${escapar(d.motivo)}</p>` +
    `<p style="color:#666;font-size:13px">Ultima medicion: ${escapar(fecha)}</p>` +
    (tabla ? `<table style="border-collapse:collapse;width:100%;font-size:14px"><tr style="background:#f2f2f2"><th align="left" style="padding:6px 10px">Parametro</th><th align="left" style="padding:6px 10px">Medido</th><th align="left" style="padding:6px 10px">Norma</th><th></th></tr>${tabla}</table>` : '') +
    `<p style="margin-top:16px"><b>${escapar(t.consejo)}</b></p>` +
    `<p style="color:#888;font-size:12px">Aviso automatico basado en las mediciones registradas en AquaMonitor. ` +
    `Puedes desactivar estos correos en el menu Notificaciones de tu cuenta.</p>` +
    `</div></div>`;

  return { asunto: t.asunto, texto, html };
}
