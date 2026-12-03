/**
 * Serveur local du site : les pages + l'agent IA (POST /api/chat).
 *   npm start   →   http://localhost:4000
 * La clé de l'agent se met dans .env (voir .env.example). Sans clé, le site
 * marche quand même : l'assistant répond avec ses réponses de secours.
 */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

// .env, sans dépendance
const envFile = path.join(ROOT, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const { answer, limited } = await import('./api/_agent.mjs');
if (typeof fetch !== 'function') {
  console.error('Node ' + process.version + ' est trop ancien pour l\'assistant IA : installez Node 18 ou plus récent.');
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json'
};
const HIDDEN = /^\/(\.env|\.git|api|tools|node_modules|server\.mjs|package)/;

async function serveFile(req, res) {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (HIDDEN.test(p)) { res.writeHead(404); return res.end(); }
  if (p.endsWith('/')) p += 'index.html';
  let file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  let info = await stat(file).catch(() => null);
  if (!info && !path.extname(file)) { file += '.html'; info = await stat(file).catch(() => null); }
  if (info && info.isDirectory()) { file = path.join(file, 'index.html'); info = await stat(file).catch(() => null); }
  if (!info) {
    res.writeHead(404, { 'Content-Type': TYPES['.html'] });
    return res.end(await readFile(path.join(ROOT, '404.html')).catch(() => 'Page introuvable'));
  }
  const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
  // vidéos : lecture par morceaux (Safari l'exige)
  const range = req.headers.range && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
  const data = await readFile(file);
  if (range) {
    const start = range[1] ? +range[1] : 0;
    const end = range[2] ? Math.min(+range[2], data.length - 1) : data.length - 1;
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${data.length}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
    return res.end(data.subarray(start, end + 1));
  }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' });
  res.end(data);
}

async function chat(req, res) {
  const json = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); };
  if (limited(req.socket.remoteAddress || '')) return json(429, { reply: 'Je reprends mon souffle : reposez votre question dans quelques secondes.', suggestions: [] });
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 20_000) return json(413, { error: 'trop long' }); }
  let body = {};
  try { body = JSON.parse(raw || '{}'); } catch (e) { return json(400, { error: 'JSON invalide' }); }
  const out = await answer(body);
  json(out.status, out.body);
}

const PORT = +process.env.PORT || 4000;
http.createServer((req, res) => {
  const route = req.url.split('?')[0];
  if (route === '/api/chat') {
    if (req.method !== 'POST') { res.writeHead(405); return res.end(); }
    return chat(req, res).catch((e) => { console.error(e); res.writeHead(500); res.end(); });
  }
  serveFile(req, res).catch((e) => { console.error(e); res.writeHead(500); res.end(); });
}).listen(PORT, () => {
  const ai = process.env.XAI_API_KEY ? 'Grok' : process.env.GROQ_API_KEY ? 'Groq' : null;
  console.log(`ZkilZ : http://localhost:${PORT}`);
  console.log(ai ? `Assistant IA : branché sur ${ai}` : 'Assistant IA : pas de clé dans .env, réponses de secours seulement (voir .env.example)');
});
