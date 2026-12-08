// Validación compartida: la usa el navegador (para no hacer solicitudes innecesarias)
// y el servidor (por seguridad, porque nunca hay que confiar solo en el navegador).
export const MIN_PALABRAS = 8;
export const MAX_CARACTERES = 5000;

export function limpiar(texto) {
  return String(texto ?? '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')                                   // quita etiquetas HTML
    .replace(/[\u0000-\u001F\u007F​-‍﻿]/g, ' ')  // caracteres invisibles
    .replace(/\s+/g, ' ')
    .trim();
}

export function validar(entrada) {
  const crudo = String(entrada ?? '');
  if (crudo.trim() === '') return { ok: false, error: 'El campo está vacío. Escribe o pega el texto de una noticia.' };

  const avisos = [];
  if (/<[a-z!\/][^>]*>/i.test(crudo)) avisos.push('Se eliminaron etiquetas HTML del texto.');
  let texto = limpiar(crudo);

  if (!/\p{L}/u.test(texto)) return { ok: false, error: 'El texto no contiene palabras (solo símbolos, números o emojis).' };

  const palabras = texto.match(/[\p{L}\p{N}]+/gu) || [];
  const distintas = new Set(palabras.map((p) => p.toLowerCase()));
  if (palabras.length < MIN_PALABRAS || distintas.size < 5) {
    return { ok: false, error: `El texto es demasiado corto o incompleto (${palabras.length} palabras). Escribe al menos ${MIN_PALABRAS} palabras.` };
  }

  if (texto.length > MAX_CARACTERES) {
    texto = texto.slice(0, MAX_CARACTERES);
    avisos.push(`El texto era muy largo; se analizaron solo los primeros ${MAX_CARACTERES} caracteres.`);
  }
  return { ok: true, texto, avisos };
}
