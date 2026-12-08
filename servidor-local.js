// Servidor local (sin dependencias) para probar en tu computadora: node servidor-local.js
// Sirve la página y la ruta /api/analizar. En Vercel este archivo no se usa (por eso no se llama server.js: Vercel lo tomaría como servidor).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import handler from './api/analizar.js';

const raiz = path.dirname(fileURLToPath(import.meta.url));

// Lee la API key del archivo .env (si existe)
try {
  for (const linea of fs.readFileSync(path.join(raiz, '.env'), 'utf8').split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z_]+)\s*=\s*"?([^"]*)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
} catch { /* sin .env: se usa la variable de entorno del sistema */ }

// Solo estos archivos son públicos (así nunca se sirve el .env)
const PUBLICOS = {
  '/': ['index.html', 'text/html'],
  '/index.html': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/script.js': ['script.js', 'text/javascript'],
  '/lib/validar.js': ['lib/validar.js', 'text/javascript']
};

const PUERTO = process.env.PORT || 3000;
http.createServer((req, res) => {
  const ruta = req.url.split('?')[0];
  if (ruta === '/api/analizar') return handler(req, res);
  const archivo = PUBLICOS[ruta];
  if (!archivo) { res.statusCode = 404; return res.end('No encontrado'); }
  res.setHeader('Content-Type', archivo[1] + '; charset=utf-8');
  fs.createReadStream(path.join(raiz, archivo[0])).pipe(res);
}).listen(PUERTO, () => {
  console.log(`Detector de noticias en http://localhost:${PUERTO}`);
  if (!process.env.GROQ_API_KEY) console.warn('⚠ Falta GROQ_API_KEY (ponla en el archivo .env)');
});
