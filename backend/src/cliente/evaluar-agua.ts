// Evalua si el agua es consumible a partir de la ultima medicion (mismos umbrales que Calidad)

export type Veredicto = 'consumible' | 'precaucion' | 'no_consumible' | 'sin_datos';

export interface Medicion {
  ph?: number | null;
  turbidez?: number | null;
  cloro?: number | null;
  temperatura?: number | null;
  fechaMedicion: Date;
}

export interface Parametro {
  nombre: string;
  valor: number | null;
  unidad: string;
  rango: string;
  cumple: boolean | null; // null = no se midio
}

export interface Evaluacion {
  veredicto: Veredicto;
  motivo: string;
  fechaMedicion: Date | null;
  parametros: Parametro[];
}

function parametro(
  nombre: string, valor: number | null | undefined, unidad: string,
  rango: string, dentro: (v: number) => boolean,
): Parametro {
  const medido = valor !== null && valor !== undefined;
  return { nombre, unidad, rango, valor: medido ? valor : null, cumple: medido ? dentro(valor) : null };
}

export function evaluarAgua(
  m: Medicion | null, vigenciaDias: number, ahora: Date = new Date(),
): Evaluacion {
  if (!m) {
    return { veredicto: 'sin_datos', motivo: 'Todavia no hay mediciones de este tanque.', fechaMedicion: null, parametros: [] };
  }

  const ph = parametro('pH', m.ph, '', '6.5 a 8.5', (v) => v >= 6.5 && v <= 8.5);
  const turbidez = parametro('Turbidez', m.turbidez, 'NTU', 'maximo 5', (v) => v <= 5);
  const cloro = parametro('Cloro residual', m.cloro, 'mg/L', '0.2 a 1.0', (v) => v >= 0.2 && v <= 1.0);
  const temperatura = parametro('Temperatura', m.temperatura, '°C', 'maximo 30', (v) => v <= 30);
  const base = { fechaMedicion: m.fechaMedicion, parametros: [ph, turbidez, cloro, temperatura] };

  // Un valor fuera de rango se avisa aunque la medicion sea antigua
  const malos = [ph, turbidez, temperatura].filter((p) => p.cumple === false);
  if (malos.length > 0) {
    return { ...base, veredicto: 'no_consumible', motivo: `Fuera de norma: ${malos.map((p) => p.nombre).join(', ')}.` };
  }

  const dias = Math.floor((ahora.getTime() - new Date(m.fechaMedicion).getTime()) / 86_400_000);
  if (dias > vigenciaDias) {
    return { ...base, veredicto: 'sin_datos', motivo: `La ultima medicion tiene ${dias} dias. No se puede asegurar el estado actual.` };
  }

  if (ph.cumple === null || turbidez.cumple === null) {
    return { ...base, veredicto: 'sin_datos', motivo: 'Faltan mediciones de pH o turbidez.' };
  }

  if (cloro.cumple !== true) {
    const motivo = cloro.cumple === null
      ? 'No se midio el cloro residual.'
      : 'El cloro residual esta fuera de rango.';
    return { ...base, veredicto: 'precaucion', motivo: `${motivo} Se recomienda hervir el agua antes de beberla.` };
  }

  return { ...base, veredicto: 'consumible', motivo: 'Los parametros medidos cumplen la norma.' };
}

/** El peor resultado manda: no se declara consumible si falta informacion de algun tanque */
export function veredictoGeneral(evaluaciones: Evaluacion[]): Veredicto {
  const lista = evaluaciones.map((e) => e.veredicto);
  if (lista.includes('no_consumible')) return 'no_consumible';
  if (lista.length === 0 || lista.includes('sin_datos')) return 'sin_datos';
  if (lista.includes('precaucion')) return 'precaucion';
  return 'consumible';
}
