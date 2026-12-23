// Reglas de validacion compartidas por los formularios.
// Cada funcion devuelve '' si el valor es valido, o el mensaje de error.

const SOLO_LETRAS = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:[ '\-][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$/;

export function validarNombrePropio(valor: string, campo = 'El nombre', obligatorio = true): string {
  const v = (valor || '').trim();
  if (!v) return obligatorio ? `${campo} es obligatorio.` : '';
  if (v.length < 2) return `${campo} debe tener al menos 2 letras.`;
  if (v.length > 50) return `${campo} es demasiado largo (máx. 50).`;
  if (!SOLO_LETRAS.test(v)) return `${campo} solo puede tener letras (sin números ni símbolos).`;
  return '';
}

export function validarCI(valor: string, obligatorio = true): string {
  const v = (valor || '').trim();
  if (!v) return obligatorio ? 'El carnet es obligatorio.' : '';
  if (!/^\d{5,10}(-[0-9A-Za-z]{1,2})?$/.test(v)) {
    return 'El carnet debe tener de 5 a 10 números (opcional complemento, ej. 1234567-1A).';
  }
  return '';
}

export function validarTelefono(valor: string, obligatorio = false): string {
  const v = (valor || '').replace(/\s/g, '');
  if (!v) return obligatorio ? 'El teléfono es obligatorio.' : '';
  if (!/^(\+591)?\d{7,8}$/.test(v)) return 'El teléfono debe tener 7 u 8 números (ej. 70000000).';
  return '';
}

export function validarEmail(valor: string, obligatorio = true): string {
  const v = (valor || '').trim();
  if (!v) return obligatorio ? 'El correo es obligatorio.' : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'El correo no tiene un formato válido (ej. nombre@correo.com).';
  return '';
}

export function validarDireccion(valor: string, obligatorio = true): string {
  const v = (valor || '').trim();
  if (!v) return obligatorio ? 'La dirección es obligatoria.' : '';
  if (v.length < 5) return 'La dirección es muy corta (mín. 5 caracteres).';
  if (v.length > 200) return 'La dirección es demasiado larga (máx. 200).';
  return '';
}

export interface FuerzaPassword {
  puntos: number;        // 0..4
  porcentaje: number;    // para la barra
  etiqueta: string;
  color: string;
  aceptable: boolean;    // cumple el minimo para registrarse
  faltan: string[];
}

export function fuerzaPassword(pw: string): FuerzaPassword {
  const p = pw || '';
  const faltan: string[] = [];
  const largo = p.length >= 8;
  const minus = /[a-z]/.test(p);
  const mayus = /[A-Z]/.test(p);
  const num = /\d/.test(p);
  const simbolo = /[^A-Za-z0-9]/.test(p);
  if (!largo) faltan.push('mínimo 8 caracteres');
  if (!minus || !mayus) faltan.push('mayúsculas y minúsculas');
  if (!num) faltan.push('al menos un número');
  if (!simbolo) faltan.push('un símbolo (ej. ! @ # $)');

  let puntos = 0;
  if (largo) puntos++;
  if (minus && mayus) puntos++;
  if (num) puntos++;
  if (simbolo) puntos++;
  if (p.length >= 12 && puntos >= 3) puntos = Math.min(4, puntos + (puntos === 3 ? 1 : 0));
  if (!p) puntos = 0;

  const tabla = [
    { etiqueta: 'Muy débil', color: '#e74c3c' },
    { etiqueta: 'Débil', color: '#e67e22' },
    { etiqueta: 'Aceptable', color: '#f1c40f' },
    { etiqueta: 'Segura', color: '#2ecc71' },
    { etiqueta: 'Muy segura', color: '#27ae60' },
  ];
  const t = tabla[puntos];
  // Se acepta si tiene 8+ caracteres con letras y numeros
  const aceptable = largo && /[A-Za-z]/.test(p) && num;
  return {
    puntos, porcentaje: p ? Math.max(15, puntos * 25) : 0,
    etiqueta: p ? t.etiqueta : '', color: t.color, aceptable, faltan,
  };
}

export function validarPassword(valor: string): string {
  const f = fuerzaPassword(valor);
  if (!valor) return 'La contraseña es obligatoria.';
  if (!f.aceptable) return 'La contraseña debe tener mínimo 8 caracteres, con letras y números.';
  return '';
}
