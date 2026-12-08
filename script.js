// Lógica de la página: navegación, envío a la API, resultados, historial y métricas.
// El texto del usuario siempre se muestra con textContent (nunca innerHTML) para evitar XSS.
import { validar, MAX_CARACTERES } from './lib/validar.js';

const $ = (s) => document.querySelector(s);
const NOMBRES = {
  confiable: 'Posiblemente confiable',
  falsa: 'Posiblemente falsa',
  verificar: 'Requiere verificación'
};
const SECCIONES = ['inicio', 'analisis', 'resultados', 'historial', 'acerca'];
const CLAVE_HISTORIAL = 'historial-noticias';
const metricas = { consultasIA: 0, desdeCache: 0, tiempos: [] };
let ocupado = false;
let mostrarConfirmacion = false; // la confirmación solo se muestra justo después de analizar

// ---------- Utilidades ----------
const leerHistorial = () => { try { return JSON.parse(localStorage.getItem(CLAVE_HISTORIAL)) || []; } catch { return []; } };
const guardarHistorial = (h) => { try { localStorage.setItem(CLAVE_HISTORIAL, JSON.stringify(h)); } catch {} };
const normalizar = (t) => t.toLowerCase().replace(/\s+/g, ' ').trim();

function el(etiqueta, clase, texto) {
  const n = document.createElement(etiqueta);
  if (clase) n.className = clase;
  if (texto != null) n.textContent = texto;
  return n;
}

// ---------- Navegación ----------
function navegar() {
  const id = location.hash.slice(1);
  const actual = SECCIONES.includes(id) ? id : 'inicio';
  SECCIONES.forEach((s) => { $('#' + s).hidden = s !== actual; });
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('activo', a.getAttribute('href') === '#' + actual));
  if (actual === 'resultados') {
    const ultimo = leerHistorial()[0];
    mostrarResultado(ultimo && mostrarConfirmacion ? ultimo : ultimo && { ...ultimo, confirmacion: null });
    mostrarConfirmacion = false;
  }
  if (actual === 'historial') mostrarHistorial();
  if (actual === 'acerca') mostrarMetricas();
  $('#' + actual + ' h1').focus({ preventScroll: true });
  requestAnimationFrame(() => window.scrollTo(0, 0));
}
window.addEventListener('hashchange', navegar);

// ---------- Análisis ----------
function mensaje(tipo, texto) { $('#mensajes').replaceChildren(el('div', tipo, texto)); }

async function analizar() {
  if (ocupado) return; // evita doble clic = doble solicitud
  $('#mensajes').replaceChildren();

  const v = validar($('#texto').value);
  if (!v.ok) return mensaje('error', v.error); // no se consulta a la IA

  // Caché: si ya se analizó este mismo texto, no se vuelve a llamar a la API
  const previo = leerHistorial().find((h) => normalizar(h.texto) === normalizar(v.texto));
  if (previo) {
    metricas.desdeCache++;
    return guardarYMostrar({ ...previo, desdeCache: true, fecha: new Date().toISOString(),
      confirmacion: 'Este texto ya se había analizado. Se muestra el resultado guardado sin volver a consultar la IA.' });
  }

  ocupado = true;
  const boton = $('#btn-analizar');
  boton.disabled = true; boton.textContent = 'Analizando...';
  mensaje('info', 'Enviando el texto al modelo de IA, espera un momento...');
  const inicio = performance.now();
  try {
    const r = await fetch('/api/analizar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texto: v.texto })
    });
    const datos = await r.json().catch(() => ({ error: 'El servidor respondió algo inesperado.' }));
    if (!r.ok) throw new Error(datos.error || 'Error ' + r.status);

    const ms = Math.round(performance.now() - inicio);
    metricas.consultasIA++; metricas.tiempos.push(ms);
    $('#mensajes').replaceChildren();
    guardarYMostrar({ ...datos, texto: v.texto, avisos: [...v.avisos], ms, desdeCache: false, fecha: new Date().toISOString(),
      confirmacion: 'Análisis completado correctamente.' });
  } catch (e) {
    mensaje('error', e.message === 'Failed to fetch' ? 'No hay conexión con el servidor.' : e.message);
  } finally {
    ocupado = false; boton.disabled = false; boton.textContent = 'Analizar noticia';
  }
}

function guardarYMostrar(resultado) {
  mostrarConfirmacion = true;
  const historial = leerHistorial().filter((h) => normalizar(h.texto) !== normalizar(resultado.texto));
  guardarHistorial([resultado, ...historial].slice(0, 10));
  if (location.hash === '#resultados') navegar(); else location.hash = '#resultados';
}

// ---------- Resultados ----------
function mostrarResultado(r) {
  const caja = $('#resultado');
  if (!r) {
    const p = el('p', null, 'Todavía no hay resultados. ');
    const a = el('a', null, 'Analizar una noticia'); a.href = '#analisis';
    p.append(a);
    return caja.replaceChildren(p);
  }

  const div = el('div', 'resultado');
  if (r.confirmacion) div.append(el('div', 'exito', r.confirmacion));
  div.append(
    el('p', null, 'Clasificación:'),
    el('p', 'clasificacion ' + r.clasificacion, NOMBRES[r.clasificacion]),
    el('p', null, `Confianza: ${r.confianza}%`),
    el('h3', null, 'Explicación'),
    el('p', null, r.explicacion)
  );
  if (r.senales?.length) {
    const ul = el('ul');
    r.senales.forEach((s) => ul.append(el('li', null, s)));
    div.append(el('h3', null, 'Señales detectadas'), ul);
  }
  (r.avisos || []).forEach((a) => div.append(el('div', 'aviso', a)));
  div.append(
    el('p', 'pequeno', r.desdeCache
      ? 'Este texto ya se había analizado, se muestra el resultado guardado (no se consultó la API).'
      : `Tiempo de respuesta: ${r.ms} ms. Modelo: ${r.modelo}.`),
    el('h3', null, 'Texto analizado'),
    el('div', 'texto-analizado', r.texto)
  );
  const otra = el('a', null, 'Analizar otra noticia'); otra.href = '#analisis';
  const p = el('p'); p.append(otra);
  div.append(p, el('p', 'pequeno', 'El resultado es orientativo. Verifique la información en fuentes oficiales.'));
  caja.replaceChildren(div);
}

// ---------- Historial ----------
function mostrarHistorial() {
  const lista = $('#lista-historial');
  const historial = leerHistorial();
  if (!historial.length) return lista.replaceChildren(el('li', null, 'No hay consultas guardadas.'));
  lista.replaceChildren(...historial.map((h, i) => {
    const li = el('li');
    const fecha = new Date(h.fecha).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
    const enlace = el('a', null, 'ver');
    enlace.href = '#resultados';
    enlace.addEventListener('click', () => {
      const lista = leerHistorial(); const [elegido] = lista.splice(i, 1);
      guardarHistorial([{ ...elegido, desdeCache: true }, ...lista]); // lo pone primero para verlo
    });
    li.append(
      el('b', 'clasificacion-mini ' + h.clasificacion, NOMBRES[h.clasificacion]),
      ` (${fecha}): ${h.texto.slice(0, 100)}${h.texto.length > 100 ? '...' : ''} `,
      enlace
    );
    return li;
  }));
}
$('#btn-borrar').addEventListener('click', () => {
  if (!leerHistorial().length) return;
  guardarHistorial([]); mostrarHistorial();
  $('#lista-historial').before(el('div', 'exito', 'Historial borrado correctamente.'));
  setTimeout(() => document.querySelectorAll('#historial .exito').forEach((n) => n.remove()), 3000);
});

// ---------- Métricas ----------
function mostrarMetricas() {
  const t = metricas.tiempos;
  const filas = [
    ['Consultas enviadas a la API', metricas.consultasIA],
    ['Consultas resueltas desde el historial (sin API)', metricas.desdeCache],
    ['Tiempo promedio de respuesta', t.length ? Math.round(t.reduce((a, b) => a + b) / t.length) + ' ms' : '-'],
    ['Respuesta más rápida / más lenta', t.length ? `${Math.min(...t)} ms / ${Math.max(...t)} ms` : '-']
  ];
  $('#metricas').replaceChildren(...filas.map(([k, v]) => {
    const tr = el('tr'); tr.append(el('td', null, k), el('td', null, String(v))); return tr;
  }));
}

// ---------- Formulario y ejemplos ----------
const EJEMPLOS = {
  verdadera: 'La Comisión Nacional del Agua informó en un comunicado que el nivel de las presas del Sistema Cutzamala se ubicó en 58 por ciento de su capacidad, cinco puntos más que en la misma fecha del año pasado, según datos de su monitoreo semanal.',
  falsa: '¡¡ATENCIÓN!! Científicos ocultan que dormir con una cebolla en el cuarto elimina todos los virus y CURA la gripe al 100%. Las farmacéuticas no quieren que lo sepas. ¡COMPÁRTELO antes de que lo borren!',
  rumor: 'Circula en redes sociales que el próximo lunes se suspenderán las clases en todo el estado por las bajas temperaturas, aunque hasta el momento no ha sido confirmado por la Secretaría de Educación.',
  incompleta: 'El presidente dijo que mañana',
  especiales: 'La Secretaría de Salud informó que el 85 % de la población —según datos oficiales «actualizados»— ya recibió su vacuna; año 2026, señal ñ, ü, €, #salud @ssa <> & * ~ ^'
};
const contador = () => {
  const n = $('#texto').value.length;
  $('#contador').textContent = `${n.toLocaleString('es-MX')} / ${MAX_CARACTERES.toLocaleString('es-MX')}`;
  $('#contador').parentElement.classList.toggle('excedido', n > MAX_CARACTERES);
};
$('#texto').addEventListener('input', contador);
$('#form').addEventListener('submit', (e) => { e.preventDefault(); analizar(); });
$('#btn-limpiar').addEventListener('click', () => { $('#texto').value = ''; contador(); $('#mensajes').replaceChildren(); });
document.querySelectorAll('[data-ejemplo]').forEach((b) => b.addEventListener('click', () => {
  $('#texto').value = EJEMPLOS[b.dataset.ejemplo]; contador(); $('#mensajes').replaceChildren();
}));

navegar();
