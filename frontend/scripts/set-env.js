// Genera src/environments/environment.prod.ts a partir de la variable de entorno API_URL.
// Se usa en el hosting del frontend (Vercel/Netlify) antes de compilar:
//   API_URL=https://mi-backend.onrender.com node scripts/set-env.js && npm run build
const fs = require('fs');
const path = require('path');

const raw = process.env.API_URL;
if (!raw) {
  console.error('ERROR: falta la variable API_URL (ej. https://mi-backend.onrender.com)');
  process.exit(1);
}
const base = raw.trim().replace(/\/+$/, '').replace(/\/api$/, '');
if (!/^https?:\/\//.test(base)) {
  console.error(`ERROR: API_URL debe empezar con http:// o https:// (recibido: ${raw})`);
  process.exit(1);
}

const contenido = `// GENERADO por scripts/set-env.js — no editar a mano
export const environment = {
  production: true,
  apiUrl: '${base}/api',
  wsUrl: '${base}/aquamonitor',
};
`;
fs.writeFileSync(path.join(__dirname, '..', 'src', 'environments', 'environment.prod.ts'), contenido);
console.log(`environment.prod.ts generado -> ${base}`);
