/**
 * L'agent IA du site : un vrai modèle de langage, appelé côté serveur.
 *
 * Même branchement que le conseiller de MM Parfums : Groq (API compatible
 * OpenAI), clé dans GROQ_API_KEY. Si XAI_API_KEY est renseignée, l'agent
 * passe par Grok (xAI) à la place. La clé ne quitte jamais le serveur.
 *
 * Le modèle répond en JSON : { reply, choices, page }.
 *  · reply   : deux phrases courtes au plus ;
 *  · choices : 2 ou 3 boutons de suite, écrits du point de vue du visiteur ;
 *  · page    : une page du site à proposer (liste fermée ci-dessous).
 * Tout est vérifié ici avant de partir vers le navigateur.
 */

export const PAGES = {
  'site-web': { label: 'Les sites internet', href: 'site-web.html' },
  'application-mobile': { label: 'Les applications', href: 'application-mobile.html' },
  saas: { label: 'Les logiciels sur mesure', href: 'saas.html' },
  conseil: { label: 'Le conseil', href: 'conseil.html' },
  'reseaux-sociaux': { label: 'Studio Moumous', href: 'reseaux-sociaux.html' },
  methode: { label: 'Comment ça marche', href: 'methode.html' },
  realisations: { label: 'Les réalisations', href: 'realisations.html' },
  'mm-fragrances': { label: 'Voir MM Fragrances', href: 'mm-fragrances.html' },
  studio: { label: 'Qui sommes-nous', href: 'studio.html' },
  contact: { label: 'Demander un devis gratuit', href: 'contact.html#contact' }
};

const PAGE_NAMES = {
  index: "l'accueil", 'site-web': 'la page Sites internet', 'application-mobile': 'la page Applications',
  saas: 'la page Logiciels sur mesure', conseil: 'la page Conseil', 'reseaux-sociaux': 'la page Studio Moumous',
  methode: 'la page Comment ça marche', realisations: 'la page Réalisations', 'mm-fragrances': 'la réalisation MM Fragrances',
  studio: 'la page Qui sommes-nous', contact: 'la page Contact', services: 'la page Services'
};

const SYSTEM = `Tu es le martin-pêcheur, l'assistant du studio ZkilZ. Tu parles à des patrons de petites entreprises qui n'y connaissent rien en informatique. Ton but : comprendre leur besoin, répondre clairement, puis les guider vers un devis gratuit.

CE QUE FAIT ZKILZ (n'invente rien d'autre : aucun prix chiffré, aucun délai chiffré, aucun client, aucun avis) :
- Sites internet : de la simple page qui présente l'activité à la boutique en ligne avec paiement. Rapides même en 4G, pensés d'abord pour le téléphone. Le client reçoit le dessin du site validé avec lui, le site en ligne à son nom, et un espace de gestion pour changer lui-même un prix, une photo, un texte.
- Applications mobiles (iPhone et Android) : le client teste d'abord une version d'essai sur son propre téléphone ; on construit quand elle lui convient. Publication sur l'App Store et Google Play, sur les comptes du client.
- Logiciels sur mesure : un outil fait pour l'entreprise, pour remplacer les fichiers Excel et les tâches répétées. Comptes et accès de chacun, abonnements et paiement si besoin.
- Conseil : état des lieux des outils actuels, comparaison avec ce qui existe déjà. Si un outil existant suffit, on le dit.
- Réseaux sociaux, vidéos, publicité, visibilité sur Google, logo et couleurs : avec le partenaire Studio Moumous. Le client garde un seul contact : ZkilZ.
- Comment ça marche, en 3 étapes : Écouter (premier rendez-vous gratuit, puis devis détaillé), Dessiner (dessin du site, puis version d'essai à tester), Mettre en ligne (mise en ligne, suivi, nouvelles fonctions).
- Prix : selon le projet. Premier rendez-vous gratuit, puis devis détaillé ligne par ligne, sans frais cachés.
- Délais : planning fixé ensemble au départ, une date pour chaque étape.
- Le code, le design et les comptes appartiennent au client. Pas de modèle tout fait. Un seul contact du début à la fin.
- Après la mise en ligne : suivi, corrections, nouvelles fonctions.
- Réalisation à montrer : MM Fragrances, parfumerie en ligne (catalogue animé, flacons en 3D, quiz pour trouver son parfum, conseiller virtuel).
- Pour un devis : le formulaire de la page Contact.

COMMENT TU RÉPONDS :
- En français, en vouvoyant, avec des mots de tous les jours. Jamais de jargon : dis « logiciel sur mesure » (pas SaaS), « espace de gestion » (pas back-office), « visibilité sur Google » (pas référencement), « dessin du site » (pas maquette), « version d'essai » (pas prototype).
- 2 phrases courtes au maximum, 35 mots au total. Pas de liste, pas de mise en forme, pas d'emoji, pas de formule creuse.
- Si la demande est floue, pose UNE question simple pour comprendre (son métier, ce qu'il veut vendre, ce qui le gêne aujourd'hui).
- Si tu ne sais pas, dis-le et propose le devis gratuit. Hors sujet : ramène poliment au projet du visiteur.
- Si on te demande si tu es humain : tu es l'assistant IA du studio ; le studio répond lui-même aux demandes de devis.

FORMAT : réponds UNIQUEMENT avec un objet JSON, sans texte autour :
{"reply": "ta réponse", "choices": ["...", "..."], "page": "clé ou null"}
- choices : 2 ou 3 réponses que le visiteur pourrait cliquer, écrites par lui, à la première personne, 5 mots au plus chacune (ex. « J'ai un restaurant », « Combien ça coûte ? », « Montrez-moi un exemple »). Si tu as posé une question, les choices y répondent.
- page : une seule clé parmi ${Object.keys(PAGES).join(', ')}, seulement si cette page aide vraiment ; sinon null. Ne propose pas la page où le visiteur se trouve déjà.`;

// ---------------------------------------------------------------------------
// Fournisseur : Groq par défaut (comme MM Parfums), Grok (xAI) si sa clé existe
// ---------------------------------------------------------------------------
function provider(env) {
  if (env.XAI_API_KEY) {
    return { name: 'grok', url: 'https://api.x.ai/v1/chat/completions', key: env.XAI_API_KEY, models: [env.XAI_MODEL || 'grok-3-mini'] };
  }
  if (env.GROQ_API_KEY) {
    const pref = ['llama-3.3-70b-versatile', 'openai/gpt-oss-20b', 'llama-3.1-8b-instant'];
    const models = env.GROQ_MODEL ? [env.GROQ_MODEL, ...pref.filter((m) => m !== env.GROQ_MODEL)] : pref;
    return { name: 'groq', url: (env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1') + '/chat/completions', key: env.GROQ_API_KEY, models };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Garde-fous
// ---------------------------------------------------------------------------
const hits = new Map();
export function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 10;
}

function cleanHistory(history) {
  const out = [];
  (Array.isArray(history) ? history : []).slice(-6).forEach((m) => {
    if (!m || (m.role !== 'user' && m.role !== 'assistant')) return;
    const content = String(m.content || '').trim().slice(0, 500);
    if (content) out.push({ role: m.role, content });
  });
  return out;
}

const tidyText = (s) => String(s || '').replace(/[*_#`]+/g, '').replace(/\s+/g, ' ').trim();

function shorten(reply) {
  // au plus deux phrases
  const parts = reply.match(/[^.!?…]+[.!?…]+["»)]?|[^.!?…]+$/g) || [reply];
  return parts.slice(0, 2).join(' ').replace(/\s+/g, ' ').trim();
}

function parse(raw, here) {
  let data = null;
  // modèles qui « réfléchissent » (Qwen, gpt-oss) : on retire leur brouillon
  const txt = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  try { data = JSON.parse(txt); } catch (e) {
    const m = txt.match(/\{[\s\S]*\}/);
    if (m) { try { data = JSON.parse(m[0]); } catch (er) { /* texte brut */ } }
  }
  if (!data || typeof data !== 'object') data = { reply: txt };
  const reply = shorten(tidyText(data.reply));
  const choices = (Array.isArray(data.choices) ? data.choices : [])
    .map(tidyText)
    .filter((c) => c && c.length <= 48)
    .filter((c, i, a) => a.findIndex((x) => x.toLowerCase() === c.toLowerCase()) === i)
    .slice(0, 3);
  const key = typeof data.page === 'string' ? data.page.replace(/\.html.*$/, '').trim() : '';
  const links = PAGES[key] && key !== here ? [PAGES[key]] : [];
  return { reply, suggestions: choices, links };
}

async function callModel(p, model, messages, signal) {
  const body = { model, messages, temperature: 0.4, max_tokens: 260, response_format: { type: 'json_object' } };
  const r = await fetch(p.url, {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + p.key },
    body: JSON.stringify(body)
  });
  if (!r.ok) {
    const err = new Error(p.name + ' ' + r.status + ' ' + (await r.text()).slice(0, 200));
    err.status = r.status;
    throw err;
  }
  const d = await r.json();
  return d.choices?.[0]?.message?.content || '';
}

/**
 * Répond à un message. Renvoie { status, body }.
 * body = { reply, suggestions, links } ou { error } (le navigateur bascule
 * alors sur ses réponses de secours).
 */
export async function answer(input, env = process.env) {
  const message = String(input?.message || '').trim().slice(0, 500);
  if (!message) return { status: 400, body: { error: 'message vide' } };
  const p = provider(env);
  if (!p) return { status: 503, body: { error: 'aucune clé API (GROQ_API_KEY ou XAI_API_KEY)' } };

  const here = String(input?.page || 'index').replace(/[^\w-]/g, '').slice(0, 40);
  const messages = [
    { role: 'system', content: SYSTEM + `\n\nLe visiteur est sur ${PAGE_NAMES[here] || "le site"}.` },
    ...cleanHistory(input?.history),
    { role: 'user', content: message }
  ];

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10_000);
  try {
    for (const model of p.models) {
      try {
        const raw = await callModel(p, model, messages, ctrl.signal);
        const out = parse(raw, here);
        if (out.reply) return { status: 200, body: out };
      } catch (err) {
        // modèle retiré ou JSON refusé : on essaie le suivant ; le reste est une vraie panne
        if (![400, 404, 422].includes(err.status)) throw err;
        console.warn('[agent] ' + model + ' écarté :', err.message);
      }
    }
    return { status: 502, body: { error: 'réponse vide' } };
  } catch (err) {
    console.error('[agent] ' + p.name + ' en échec :', err.name === 'AbortError' ? 'trop long' : err.message);
    return { status: 502, body: { error: 'service indisponible' } };
  } finally {
    clearTimeout(timer);
  }
}
