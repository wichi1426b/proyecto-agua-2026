import { evaluarAgua, veredictoGeneral } from './evaluar-agua';

const ahora = new Date('2026-06-10T12:00:00Z');
const buena = { ph: 7.2, turbidez: 2, cloro: 0.5, temperatura: 16, fechaMedicion: new Date('2026-06-09T12:00:00Z') };
const ver = (cambios: object) => evaluarAgua({ ...buena, ...cambios }, 7, ahora).veredicto;

describe('evaluarAgua', () => {
  it('consumible cuando todo cumple', () => expect(ver({})).toBe('consumible'));
  it('no consumible con pH fuera de rango', () => expect(ver({ ph: 5.8 })).toBe('no_consumible'));
  it('no consumible con turbidez alta', () => expect(ver({ turbidez: 8 })).toBe('no_consumible'));
  it('precaucion con cloro fuera de rango', () => expect(ver({ cloro: 0.1 })).toBe('precaucion'));
  it('precaucion si no se midio el cloro', () => expect(ver({ cloro: null })).toBe('precaucion'));
  it('sin datos si falta el pH', () => expect(ver({ ph: null })).toBe('sin_datos'));
  it('sin datos si la medicion es antigua', () =>
    expect(ver({ fechaMedicion: new Date('2026-01-01') })).toBe('sin_datos'));
  it('una medicion antigua fuera de norma sigue avisando', () =>
    expect(ver({ ph: 5, fechaMedicion: new Date('2026-01-01') })).toBe('no_consumible'));
  it('sin datos cuando no hay medicion', () => expect(evaluarAgua(null, 7, ahora).veredicto).toBe('sin_datos'));
});

describe('veredictoGeneral', () => {
  const e = (cambios: object | null) => evaluarAgua(cambios && { ...buena, ...cambios }, 7, ahora);
  it('manda el peor resultado', () => expect(veredictoGeneral([e({}), e({ ph: 5 })])).toBe('no_consumible'));
  it('no asegura consumo si falta un tanque', () => expect(veredictoGeneral([e({}), e(null)])).toBe('sin_datos'));
  it('sin tanques no hay datos', () => expect(veredictoGeneral([])).toBe('sin_datos'));
});
