# Detector de noticias falsas con IA

Aplicación web inteligente que analiza el texto de una noticia con un modelo de lenguaje (API gratuita de Groq)
y la clasifica como **posiblemente confiable**, **posiblemente falsa** o **requiere verificación**, con una explicación.

## Archivos

```
detector-noticias-ia/
├── index.html          Pantallas: Inicio, Análisis, Resultados, Historial, Acerca de
├── style.css           Estilos y diseño adaptable a celulares
├── script.js           Lógica de la página (envío a la API, resultados, historial, mensajes)
├── lib/validar.js      Validación del texto (la usan la página y el servidor)
├── api/analizar.js     Backend: llama a la API de Groq con la key protegida
├── servidor-local.js   Servidor para ejecutar el proyecto en tu computadora
├── tests/pruebas.js    22 pruebas automáticas
├── package.json
├── .env.example        Plantilla para tu API key
└── .gitignore          Evita subir tu .env a GitHub
```

## 1. Requisitos
- Node.js 18 o superior: https://nodejs.org (versión LTS).
- Una API key gratuita de Groq: https://console.groq.com/keys

## 2. Ejecutar en tu computadora
1. Descomprime el ZIP.
2. Dentro de la carpeta, crea un archivo llamado `.env` con esta línea (tu key real):
   ```
   GROQ_API_KEY=gsk_tu_clave
   ```
3. Abre una terminal en la carpeta y ejecuta:
   ```
   node servidor-local.js
   ```
4. Abre http://localhost:3000

Pruebas automáticas (no gastan tu límite de Groq): `node tests/pruebas.js`

## 3. Publicar en internet (Vercel)
1. Sube los archivos a un repositorio nuevo de GitHub (sin el archivo `.env`).
2. En https://vercel.com → Add New → Project → importa el repositorio.
3. Framework Preset: **Other**.
4. Environment Variables: `GROQ_API_KEY` = tu key.
5. Deploy. El enlace que te da Vercel es tu enlace público.

## Errores comunes
| Mensaje | Solución |
|---|---|
| `⚠ Falta GROQ_API_KEY` | El archivo `.env` no existe, no está en la carpeta correcta o se llama `.env.txt`. |
| “La API key no es válida” | Crea otra key en console.groq.com/keys y reemplázala. |
| “Demasiadas solicitudes” | Límite del plan gratis: espera un minuto. |
| `EADDRINUSE` | Ya hay un servidor abierto en otra ventana; ciérrala. |
| En Vercel: “No entrypoint found” | En Settings → Build and Deployment, cambia Framework Preset a **Other** y vuelve a publicar. |
