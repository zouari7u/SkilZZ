/**
 * POST /api/chat — l'agent IA du site (fonction serverless, Vercel ou autre).
 *
 *   corps    : { message, history: [{ role, content }], page }
 *   réponse  : { reply, suggestions: [], links: [] }
 *
 * Variable d'environnement : GROQ_API_KEY (comme MM Parfums), ou XAI_API_KEY
 * pour Grok. Toute la logique est dans api/_agent.mjs, partagée avec
 * server.mjs (le serveur local : npm start).
 */
import { answer, limited } from './_agent.mjs';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST seulement' });
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  if (limited(ip)) return res.status(429).json({ reply: 'Je reprends mon souffle : reposez votre question dans quelques secondes.', suggestions: [] });
  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body || '{}'); } catch (e) { body = {}; } }
  const out = await answer(body);
  return res.status(out.status).json(out.body);
}
