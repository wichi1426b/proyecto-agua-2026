import { decidirAviso } from './reglas';
import { plantillaAviso } from './plantillas';

describe('decidirAviso', () => {
  it('avisa cuando el agua pasa a no consumible', () => expect(decidirAviso('consumible', 'no_consumible')).toBe('no_consumible'));
  it('avisa si la primera medicion ya es mala', () => expect(decidirAviso(null, 'precaucion')).toBe('precaucion'));
  it('no repite el mismo estado', () => expect(decidirAviso('no_consumible', 'no_consumible')).toBeNull());
  it('avisa cuando se recupera', () => expect(decidirAviso('no_consumible', 'consumible')).toBe('recuperada'));
  it('no avisa si todo sigue bien', () => expect(decidirAviso('consumible', 'consumible')).toBeNull());
  it('no avisa la primera medicion buena', () => expect(decidirAviso(null, 'consumible')).toBeNull());
  it('no avisa con datos incompletos', () => expect(decidirAviso('consumible', 'sin_datos')).toBeNull());
  it('empeorar de precaucion a no consumible avisa', () => expect(decidirAviso('precaucion', 'no_consumible')).toBe('no_consumible'));
});

describe('plantillaAviso', () => {
  const datos = {
    nombre: '<script>alert(1)</script>', tanque: 'Tanque Sur', zona: 'Zona Sur',
    motivo: 'Fuera de norma: pH.', fechaMedicion: new Date('2026-06-01T12:00:00Z'),
    parametros: [{ nombre: 'pH', valor: 5.8, unidad: '', rango: '6.5 a 8.5', cumple: false }],
  };
  it('escapa el nombre en el HTML', () => {
    const m = plantillaAviso('no_consumible', datos);
    expect(m.html).not.toContain('<script>');
    expect(m.html).toContain('&lt;script&gt;');
  });
  it('incluye el parametro y un consejo', () => {
    const m = plantillaAviso('no_consumible', datos);
    expect(m.texto).toContain('pH');
    expect(m.texto).toContain('No la bebas');
  });
  it('el asunto cambia segun el tipo', () => {
    expect(plantillaAviso('recuperada', datos).asunto).toContain('vuelve');
    expect(plantillaAviso('precaucion', datos).asunto).toContain('precaucion');
  });
});

import { decidirAvisoNivel } from './reglas';

describe('decidirAvisoNivel', () => {
  it('avisa al bajar a minimo o critico', () => {
    expect(decidirAvisoNivel('optimo', 'minimo')).toBe('nivel_minimo');
    expect(decidirAvisoNivel('minimo', 'critico')).toBe('nivel_critico');
    expect(decidirAvisoNivel(null, 'critico')).toBe('nivel_critico');
  });
  it('avisa la recuperacion solo si antes estaba bajo', () => {
    expect(decidirAvisoNivel('critico', 'optimo')).toBe('nivel_recuperado');
    expect(decidirAvisoNivel('optimo', 'optimo')).toBeNull();
    expect(decidirAvisoNivel(null, 'optimo')).toBeNull();
  });
  it('no repite el aviso si el estado no cambio', () => {
    expect(decidirAvisoNivel('minimo', 'minimo')).toBeNull();
    expect(decidirAvisoNivel('critico', 'critico')).toBeNull();
  });
});
