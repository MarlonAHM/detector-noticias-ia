// Pruebas automáticas: node tests/pruebas.js
// Simulan la API de Groq (no gastan saldo ni necesitan API key real).
import { validar } from '../lib/validar.js';
import handler, { interpretar } from '../api/analizar.js';

let ok = 0, fallas = 0;
function prueba(nombre, condicion, detalle = '') {
  condicion ? ok++ : fallas++;
  console.log(`${condicion ? 'OK   ' : 'FALLA'} ${nombre}${detalle ? ' → ' + detalle : ''}`);
}

// Simula una petición al servidor y devuelve { status, body, enviado }
// statusPorModelo: { 'modelo': 404 } para simular modelos retirados.
async function llamar(cuerpo, { metodo = 'POST', respuestaIA, statusIA = 200, statusPorModelo = {}, modelosCuenta = [] } = {}) {
  let enviado = null;
  globalThis.fetch = async (url, opciones = {}) => {
    if (url.endsWith('/models')) {
      return { ok: true, status: 200, json: async () => ({ data: modelosCuenta.map((id) => ({ id, active: true })) }) };
    }
    enviado = JSON.parse(opciones.body);
    const status = statusPorModelo[enviado.model] ?? statusIA;
    const datos = { model: enviado.model, choices: [{ message: { role: 'assistant', content: respuestaIA } }] };
    return { ok: status === 200, status, text: async () => (status === 200 ? JSON.stringify(datos) : 'error simulado') };
  };
  const res = { statusCode: 0, headers: {}, cuerpo: '', setHeader(k, v) { this.headers[k] = v; }, end(t) { this.cuerpo = t; } };
  await handler({ method: metodo, body: cuerpo }, res);
  return { status: res.statusCode, body: JSON.parse(res.cuerpo), enviado };
}

const NOTICIA = 'La Secretaría de Hacienda informó que la recaudación creció 6.1 por ciento real en los primeros nueve meses del año, según el informe trimestral.';
const RESPUESTA_OK = '{"clasificacion":"confiable","confianza":88,"explicacion":"Tono neutral y cita fuente oficial.","senales":["Cita a Hacienda","Incluye cifras"]}';

console.log('— Validación de entradas —');
let v = validar(''); prueba('Campo vacío', !v.ok, v.error);
v = validar('   \n\t  '); prueba('Solo espacios', !v.ok, v.error);
v = validar('Ayer el gobierno anunció que'); prueba('Texto incompleto', !v.ok, v.error);
v = validar('hola hola hola hola hola hola hola hola hola'); prueba('Palabra repetida', !v.ok, v.error);
v = validar('!!!??? ### $$$ 😀😀😀 123 ***'); prueba('Solo caracteres especiales', !v.ok, v.error);
v = validar('La Secretaría de Salud informó 🩺😷 que el 85 % —según datos «oficiales»— ya recibió la vacuna ñ ü €');
prueba('Caracteres especiales + texto válido', v.ok, 'aceptado sin errores');
v = validar((NOTICIA + ' ').repeat(60));
prueba('Texto demasiado extenso', v.ok && v.texto.length === 5000 && v.avisos.length === 1, `recortado a ${v.texto.length} caracteres`);
v = validar('<script>alert("xss")</script><b>El instituto informó</b> que la inflación anual fue de 4.2 por ciento en noviembre.');
prueba('HTML / XSS', v.ok && !/<|>/.test(v.texto), v.texto);

console.log('\n— Interpretación de la respuesta de la IA —');
prueba('JSON correcto', interpretar(RESPUESTA_OK).clasificacion === 'confiable');
prueba('JSON con texto alrededor', interpretar('Claro:\n' + RESPUESTA_OK + '\nListo').confianza === 88);
prueba('Confianza fuera de rango se ajusta', interpretar('{"clasificacion":"falsa","confianza":150}').confianza === 100);
let error = null; try { interpretar('{"clasificacion":"tal vez"}'); } catch (e) { error = e; }
prueba('Etiqueta inválida se rechaza', !!error);

console.log('\n— Servidor (/api/analizar) —');
process.env.GROQ_API_KEY = 'clave-de-prueba';
let r = await llamar({ texto: NOTICIA }, { respuestaIA: RESPUESTA_OK });
prueba('Noticia válida → 200', r.status === 200 && r.body.clasificacion === 'confiable', JSON.stringify(r.body).slice(0, 90));
prueba('El texto va dentro de <noticia> (anti-inyección)', r.enviado.messages[1].content.startsWith('<noticia>') && r.enviado.messages[0].role === 'system');
r = await llamar({ texto: '' }, { respuestaIA: RESPUESTA_OK });
prueba('Vacío → 400 sin llamar a la IA', r.status === 400 && r.enviado === null, r.body.error);
r = await llamar({ texto: NOTICIA }, { metodo: 'GET' });
prueba('Método GET → 405', r.status === 405);
r = await llamar({ texto: NOTICIA }, { respuestaIA: 'no sé' });
prueba('Respuesta sin JSON → 502', r.status === 502, r.body.error);
r = await llamar({ texto: NOTICIA }, { statusIA: 401 });
prueba('API key inválida → mensaje claro', r.status === 502 && r.body.error.includes('API key'), r.body.error);
r = await llamar({ texto: NOTICIA }, { statusIA: 429 });
prueba('Límite de uso → mensaje claro', r.body.error.includes('demasiadas'), r.body.error);
r = await llamar({ texto: NOTICIA }, { respuestaIA: RESPUESTA_OK, statusPorModelo: { 'llama-3.3-70b-versatile': 404 }, modelosCuenta: ['whisper-large-v3', 'openai/gpt-oss-120b'] });
prueba('Modelo retirado → elige otro automáticamente', r.status === 200 && r.body.modelo === 'openai/gpt-oss-120b', 'usó ' + r.body.modelo);
r = await llamar({ texto: NOTICIA }, { respuestaIA: RESPUESTA_OK, statusIA: 404, modelosCuenta: [] });
prueba('Ningún modelo disponible → mensaje claro', r.status === 502 && r.body.error.includes('modelo'), r.body.error);
delete process.env.GROQ_API_KEY;
r = await llamar({ texto: NOTICIA }, { respuestaIA: RESPUESTA_OK });
prueba('Sin API key configurada → 500', r.status === 500, r.body.error);

console.log(`\n${ok}/${ok + fallas} pruebas superadas`);
process.exit(fallas ? 1 : 0);
