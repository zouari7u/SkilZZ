/* ==========================================================================
   ZkilZ — l'assistant IA, en bas à droite
   · une pastille : l'avatar du martin-pêcheur et « Une question ? » ;
   · la fenêtre : une question d'accueil et quatre choix adaptés à la page,
     puis, après chaque réponse, 2 ou 3 choix pour continuer ; sur
     téléphone, elle prend tout l'écran ;
   · réponses : un vrai modèle de langage, côté serveur (POST /api/chat,
     voir api/_agent.mjs : { message, history, page } → { reply,
     suggestions, links }). Si le serveur ne répond pas, des réponses de
     secours écrites à la main prennent le relais ;
   · « Préparer ma demande de devis » : deux questions, puis le formulaire
     de contact est prérempli ;
   · la conversation suit le visiteur le temps de la session.
   ========================================================================== */
(function () {
  'use strict';
  var fab = document.getElementById('agentFab');
  var panel = document.getElementById('agentPanel');
  if (!fab || !panel) return;
  var hasGsap = !!window.gsap;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !hasGsap;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  var log = document.getElementById('agentLog');
  var chipsBox = document.getElementById('agentChips');
  var form = document.getElementById('agentForm');
  var input = document.getElementById('agentInput');
  var send = document.getElementById('agentSend');
  var statusEl = document.getElementById('agentStatus');
  var tip = document.getElementById('agentTip');
  var tipText = document.getElementById('agentTipText');
  var head = fab.querySelector('.agent-fab-av img');      // l'avatar de la pastille
  var peekHead = document.getElementById('agentAv');       // l'avatar de l'en-tête
  var ENDPOINT = (panel.dataset.endpoint || '').trim();
  try { sessionStorage.removeItem('skz-agent-off'); } catch (e) {}
  var IMG = 'assets/img/mascotte/';

  // --- Images facultatives (déposées plus tard : PROMPTS-MASCOTTE.md) -------
  function probe(src, cb) { var i = new Image(); i.onload = function () { cb(src); }; i.src = src; }
  var blinkSrc = null;
  var avatarSrc = head.getAttribute('src');
  probe(IMG + 'agent-avatar-clin.webp', function (b) { blinkSrc = b; });


  // =========================================================================
  // CONNAISSANCES — uniquement ce que dit la page
  // =========================================================================
  var fold = function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var LEAD = 'Préparer ma demande de devis';
  var K = [
    { re: /(par (quoi|ou) commencer|je ne sais pas|hesite|site ou (une )?appli|quel service|lequel choisir|conseillez)/,
      reply: "Un site vous fait connaître et vend, une application sert vos clients au quotidien, un logiciel sur mesure simplifie le travail de votre équipe. Au premier rendez-vous gratuit, on vous dit franchement ce qu'il vous faut.",
      links: [{ label: 'Les services', href: 'services.html' }], chips: [LEAD, 'Combien ça coûte ?', 'Comment ça marche ?'] },
    { re: /(abonnement|compte|inscription|connexion|role|acces|multi.?utilisateur|equipe interne)/,
      reply: "Oui : chacun a son compte et ne voit que ce qui le concerne, avec abonnements et paiement en ligne si besoin. Vous testez tout dans une version d'essai avant qu'on construise.",
      links: [{ label: 'Logiciels sur mesure', href: 'saas.html' }], chips: ['Comment tester avant ?', LEAD] },
    { re: /(store|app store|google play|publier|publication)/,
      reply: "On s'occupe de la publication sur l'App Store et Google Play, sur vos comptes à vous : l'application vous appartient.",
      links: [{ label: 'Les applications', href: 'application-mobile.html' }], chips: ['Comment tester avant ?', LEAD] },
    { re: /(tester avant|prototype|maquette|essayer|voir avant)/,
      reply: "Oui : vous testez une version d'essai sur votre propre téléphone. On construit seulement quand elle vous convient.",
      links: [{ label: 'La méthode', href: 'methode.html' }], chips: ['Combien coûte une application ?', LEAD] },
    { re: /(moumous|audiovisuel|tournage|montage|clip|film)/,
      reply: "Studio Moumous, notre partenaire, s'occupe des vidéos, des réseaux sociaux et de la publicité. Vous passez par nous : un seul contact.",
      links: [{ label: 'Studio Moumous', href: 'reseaux-sociaux.html' }], chips: ['Faut-il déjà un logo ?', LEAD] },
    { re: /\b(humain|robot|\bia\b|intelligence artificielle|chatgpt|tu es qui|vous etes qui|qui es[- ]tu|qui etes)/,
      reply: "Je suis l'assistant IA du studio. Pour parler à une personne, laissez un message : c'est le studio qui vous répond.",
      chips: [LEAD, 'Comment ça marche ?'] },
    { re: /(prix|cout|coute|tarif|combien|devis|budget|cher|payer|paiement en plusieurs)/,
      reply: "Ça dépend de ce qu'on construit : une simple page coûte bien moins qu'une application. Après un premier rendez-vous gratuit, vous recevez un devis détaillé, sans frais cachés.",
      chips: [LEAD, 'Quels sont les délais ?', 'Que comprend un site ?'] },
    { re: /(delai|combien de temps|quand|planning|rapide a faire|duree|semaines?|mois)/,
      reply: "On fixe le planning ensemble au départ, avec une date pour chaque étape. Vous savez toujours où en est votre projet.",
      chips: ['Comment ça marche ?', LEAD] },
    { re: /(appli|application|mobile|ios|android|iphone|store)/,
      reply: "Vous testez d'abord une version d'essai sur votre téléphone, et on construit quand elle vous convient. L'application est ensuite publiée sur l'App Store et Google Play, à votre nom.",
      links: [{ label: 'Les applications', href: 'application-mobile.html' }, { label: 'Les logiciels', href: 'saas.html' }], chips: ['Combien coûte une application ?', LEAD] },
    { re: /(saas|logiciel|plateforme|tableau de bord|dashboard|excel|tableur|simplifier mon travail|taches)/,
      reply: "Un logiciel sur mesure remplace vos fichiers Excel et les tâches que vous refaites chaque jour. On le dessine avec vous, et vous testez une version d'essai avant qu'on construise.",
      links: [{ label: 'Les logiciels sur mesure', href: 'saas.html' }], chips: ['Combien ça coûte ?', 'Chacun aura son compte ?', LEAD] },
    { re: /(reseau|social|sociaux|instagram|tiktok|linkedin|reel|video|contenu|motion|post)/,
      reply: "Pour les vidéos, les réseaux sociaux et la publicité, on travaille avec Studio Moumous. Vous gardez un seul contact : nous.",
      links: [{ label: 'Studio Moumous', href: 'reseaux-sociaux.html' }], chips: ['Faut-il déjà un logo ?', LEAD] },
    { re: /(conseil|audit|outil|transition|migr|sur.?mesure|logiciel existant|choisir|solution)/,
      reply: "On regarde vos outils actuels et on les compare avec ce qui existe déjà. Si un outil existant suffit, on vous le dit.",
      links: [{ label: 'Le conseil', href: 'conseil.html' }], chips: ['Comment ça marche ?', LEAD] },
    { re: /(logo|charte|identite|couleur|marque|branding|graphique)/,
      reply: "Pas besoin d'avoir déjà un logo : notre partenaire Studio Moumous peut créer votre logo et vos couleurs avant le site.",
      chips: ['Que comprend un site ?', LEAD] },
    { re: /(google|seo|referencement|trouve|visible|visibilite|recherche)/,
      reply: "Votre visibilité sur Google, c'est le métier de notre partenaire Studio Moumous. De notre côté, on livre des pages rapides et bien construites, ce que Google apprécie.",
      chips: ['Que comprend un site ?', LEAD] },
    { re: /(modifier|back.?office|admin|changer (un|les) prix|mettre a jour|autonome|moi.meme)/,
      reply: "Oui : vous changez un prix, une photo ou un texte depuis votre espace de gestion, sans appeler personne. On vous montre comment faire.",
      chips: ['Et après la mise en ligne ?', LEAD] },
    { re: /(apres|maintenance|suivi|evolution|mise a jour|support|panne|hebergement)/,
      reply: "Après la mise en ligne, on reste là pour le suivi et les nouvelles fonctions. Et vous savez modifier l'essentiel vous-même.",
      chips: ['Le code m’appartient-il ?', LEAD] },
    { re: /(appartien|proprietaire|propriete|code source|mes comptes|droits)/,
      reply: "Oui : le code, le design et les comptes sont à vous. Et chaque projet est dessiné pour vous, sans modèle tout fait.",
      chips: ['Comment ça marche ?', LEAD] },
    { re: /(site|vitrine|e.?commerce|boutique|shop|vendre en ligne|landing|page web|wordpress|shopify)/,
      reply: "De la simple page qui présente votre activité à la boutique en ligne avec paiement. Vous recevez le dessin du site validé avec vous, le site en ligne à votre nom et un espace de gestion pour le modifier.",
      links: [{ label: 'Les sites internet', href: 'site-web.html' }, { label: 'Voir une réalisation', href: 'mm-fragrances.html' }], chips: ['Combien ça coûte ?', LEAD] },
    { re: /(etape|methode|deroule|se passe|process|comment (ca|vous) (marche|travaill)|fonctionne)/,
      reply: "Trois étapes : on vous écoute et on fait un devis, on dessine le site avec vous, puis on le met en ligne. Vous validez chaque étape avant la suivante.",
      links: [{ label: 'Comment ça marche', href: 'methode.html' }], chips: ['Combien ça coûte ?', LEAD] },
    { re: /(exemple|realisation|portfolio|projet deja|reference|client|\bmm\b|parfum)/,
      reply: "MM Fragrances, une parfumerie en ligne : catalogue animé, flacons en 3D et quiz pour trouver son parfum.",
      links: [{ label: 'Voir la réalisation', href: 'mm-fragrances.html' }], chips: ['Que comprend un site ?', LEAD] },
    { re: /(interlocuteur|qui (me )?repond|m'adresse|adresser|equipe|freelance|agence|personne)/,
      reply: "Vous parlez toujours à la même personne, du premier rendez-vous à la mise en ligne.",
      chips: [LEAD] },
    { re: /(martin|pecheur|oiseau|mascotte|shinkansen)/,
      reply: "Le martin-pêcheur vise longtemps, puis plonge juste, sans éclaboussure. C'est notre façon de travailler.",
      chips: ['Comment ça marche ?'] },
    { re: /(contact|rendez|rdv|appel|telephone|mail|joindre|parler|ecrire|commencer|demarrer|lancer)/,
      reply: "Le premier rendez-vous est gratuit. Je peux préparer votre demande de devis avec vous, en deux questions.",
      chips: [LEAD] },
    { re: /^(merci|super|top|parfait|genial|ok|d'accord|cool)\b/,
      reply: "Avec plaisir. Une autre question, ou je prépare votre demande de devis ?",
      chips: [LEAD, 'Comment ça marche ?'] },
    { re: /(^|\b)(ca va|comment allez|comment vas|tu vas bien|vous allez bien)\b/,
      reply: "Très bien, merci ! Parlons de votre projet : plutôt un site, une application ou un logiciel ?",
      chips: ['Un site internet', 'Une application', 'Un logiciel sur mesure'] },
    { re: /^(salut|bonjour|bonsoir|hello|coucou|hey|yo)\b/,
      reply: "Bonjour ! Quel est votre projet : un site, une application, un logiciel ?",
      chips: ['Un site internet', 'Une application', 'Un logiciel sur mesure'] }
  ];
  var FALLBACK = {
    reply: "Je n'ai pas la réponse, mais le studio l'a sûrement. Je peux préparer votre demande de devis.",
    chips: ['Combien ça coûte ?', 'Comment ça marche ?', LEAD]
  };
  // Accueil : une question, quatre choix selon la page
  var ICON = {
    site: '<rect x="3.5" y="5" width="17" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 9h17" stroke="currentColor" stroke-width="1.8"/><circle cx="6.5" cy="7" r=".9" fill="currentColor"/>',
    phone: '<rect x="7" y="3.5" width="10" height="17" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M11 17.5h2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    tool: '<path d="M14.5 4.5a4 4 0 0 0-4 5.2L4.5 15.7l3.8 3.8 6-6a4 4 0 0 0 5.2-4l-2.7 2.7-2.6-.6-.6-2.6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    euro: '<path d="M16 7.5a5.5 5.5 0 1 0 0 9M5.5 10.5h8M5.5 13.5h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    edit: '<path d="M5 19h4L19 9l-4-4L5 15z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    search: '<circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 15.5L20 20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    users: '<circle cx="9" cy="9" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M15.5 6.2a3 3 0 0 1 0 5.6M17.5 14.8c1.4.6 2.4 1.9 3 4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    msg: '<path d="M4.5 6.5h15v9h-8l-4 3v-3h-3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    play: '<rect x="3.5" y="5.5" width="17" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10.5 9.5v5l4-2.5z" fill="currentColor"/>',
    star: '<path d="M12 4.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 9.8l5-.7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    steps: '<path d="M4 18h5v-5h5V8h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  var PAGE = (document.body.className.match(/page-([\w-]+)/) || [])[1] || 'index';
  var PRICE = ['euro', 'Savoir combien ça coûte', 'Combien ça coûte ?'];
  var STARTS = {
    index: [['site', 'Créer mon site internet', 'Je veux créer mon site internet.'], ['phone', 'Créer une application', 'Je veux créer une application mobile.'],
      ['tool', 'Simplifier mon travail', 'Je veux un logiciel pour simplifier mon travail.'], PRICE],
    'site-web': [['star', 'Ce que je reçois', 'Que comprend un site ?'], ['edit', 'Le modifier moi-même', 'Pourrai-je modifier mon site moi-même ?'],
      ['search', 'Être trouvé sur Google', 'Comment être trouvé sur Google ?'], PRICE],
    'application-mobile': [['phone', 'Tester avant', 'Puis-je tester avant ?'], ['star', 'iPhone et Android', 'Sera-t-elle sur iPhone et Android ?'],
      ['steps', 'Et après la mise en ligne ?', 'Et après la mise en ligne ?'], PRICE],
    saas: [['tool', 'Remplacer mes fichiers Excel', 'Je veux remplacer mes fichiers Excel.'], ['users', 'Un compte pour chacun', 'Chacun aura son compte ?'],
      ['star', 'Le code m’appartient ?', 'Le code m’appartient-il ?'], PRICE],
    conseil: [['tool', 'Mes outils suffisent ?', 'Mes outils actuels suffisent-ils ?'], ['steps', 'Comment ça marche', 'Comment ça marche ?'],
      ['users', 'Qui me répond ?', 'Qui me répond ?'], PRICE],
    'reseaux-sociaux': [['play', 'Vidéos et réseaux sociaux', 'Que fait Studio Moumous ?'], ['star', 'Je n’ai pas de logo', 'Je n’ai pas encore de logo.'],
      ['search', 'Être trouvé sur Google', 'Comment être trouvé sur Google ?'], ['users', 'Qui est mon contact ?', 'Qui me répond ?']],
    contact: [['msg', 'Préparer ma demande', LEAD], PRICE, ['steps', 'Les délais', 'Quels sont les délais ?'], ['users', 'Qui me répond ?', 'Qui me répond ?']]
  };
  STARTS.realisations = [['star', 'Un site comme MM Fragrances', 'Je veux un site comme MM Fragrances.']].concat(STARTS.index.slice(0, 2), [PRICE]);
  STARTS['mm-fragrances'] = STARTS.realisations;
  var starts = STARTS[PAGE] || STARTS.index;
  var PLACE = { 'site-web': 'Une question sur votre site ?', 'application-mobile': 'Une question sur votre application ?', saas: 'Une question sur votre logiciel ?', 'reseaux-sociaux': 'Une question sur vos vidéos, vos réseaux ?', contact: 'Une question avant d\'écrire ?' };
  if (PLACE[PAGE]) input.placeholder = PLACE[PAGE];

  function localAnswer(text) {
    var t = fold(text);
    for (var i = 0; i < K.length; i++) if (K[i].re.test(t)) return K[i];
    return FALLBACK;
  }

  // =========================================================================
  // ÉTAT (gardé le temps de la session)
  // =========================================================================
  var STORE = 'skz-agent-v2';
  var state = { messages: [], chips: [], flow: null };
  try { var saved = JSON.parse(sessionStorage.getItem(STORE) || 'null'); if (saved && saved.messages) state = saved; } catch (e) {}
  function save() { try { sessionStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} }

  // =========================================================================
  // AFFICHAGE
  // =========================================================================
  function scrollLog() { if (panel.hidden) return; log.scrollTop = log.scrollHeight; }
  function bubbleEl(role) {
    var row = document.createElement('div');
    row.className = 'agent-msg agent-msg--' + (role === 'user' ? 'out' : 'in');
    var b = document.createElement('p');
    row.appendChild(b);
    log.appendChild(row);
    return { row: row, p: b };
  }
  function addLinks(row, links) {
    if (!links || !links.length) return;
    var box = document.createElement('div');
    box.className = 'agent-links';
    links.forEach(function (l) {
      var a = document.createElement('a');
      a.href = l.href; a.textContent = l.label; a.className = 'agent-link';
      a.addEventListener('click', function (e) {
        var hash = l.href.indexOf('#') > -1 ? l.href.slice(l.href.indexOf('#')) : '';
        var page = l.href.split('#')[0];
        var here = !page || location.pathname.replace(/\.html$/, '').split('/').pop() === page.replace(/\.html$/, '');
        if (!here || !hash || !document.querySelector(hash)) return;
        e.preventDefault();
        goTo(hash);
        if (window.innerWidth < 640) close();
      });
      box.appendChild(a);
    });
    row.appendChild(box);
  }
  function render(m, animate, done) {
    var el = bubbleEl(m.role);
    if (animate && m.role === 'assistant' && !reduce) {
      writeInto(el.p, m.content, function () { addLinks(el.row, m.links, true); scrollLog(); done && done(); });
    } else {
      el.p.textContent = m.content;
      addLinks(el.row, m.links);
      done && done();
    }
    if (animate && !reduce) gsap.from(el.row, { y: 10, opacity: 0, duration: .4, ease: 'power3.out' });
    scrollLog();
  }
  // Il écrit : les mots apparaissent un à un, en fondu (pas de lettre à lettre
  // qui fait sauter les lignes) ; le texte complet est posé d'emblée pour les
  // lecteurs d'écran.
  function writeInto(p, text, done) {
    var words = text.split(/(\s+)/);
    p.setAttribute('aria-label', text);
    p.innerHTML = '';
    words.forEach(function (w) {
      if (/^\s+$/.test(w)) { p.appendChild(document.createTextNode(w)); return; }
      var s = document.createElement('span');
      s.className = 'agent-w'; s.textContent = w; s.setAttribute('aria-hidden', 'true');
      p.appendChild(s);
    });
    var spans = p.querySelectorAll('.agent-w');
    var step = Math.max(.018, Math.min(.045, 1.4 / spans.length));
    setStatus('écrit…');
    gsap.to(spans, { opacity: 1, duration: .3, stagger: step, ease: 'none', onComplete: function () {
      p.textContent = text; p.removeAttribute('aria-label'); setStatus(); done && done();
    } });
  }
  function setChips(list) {
    state.chips = list || [];
    chipsBox.innerHTML = '';
    if (state.chips.length) { log.appendChild(chipsBox); scrollLog(); }
    state.chips.forEach(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'agent-chip' + (c === LEAD ? ' agent-chip--lead' : ''); b.textContent = c;
      b.addEventListener('click', function () { ask(c); });
      chipsBox.appendChild(b);
      if (!reduce) gsap.from(b, { y: 8, opacity: 0, duration: .35, delay: .06 * i, ease: 'power3.out' });
    });
  }
  // après chaque réponse : les choix du modèle, et la demande de devis en dernier
  function withLead(list) {
    var out = (list || []).filter(function (c) { return c !== LEAD; }).slice(0, 3);
    if (!state.flow) out.push(LEAD);
    return out;
  }
  function renderHello() {
    var h = document.createElement('div');
    h.className = 'agent-hello';
    var hour = new Date().getHours();
    h.innerHTML = '<p class="agent-hello-hi">' + (hour < 18 && hour > 4 ? 'Bonjour' : 'Bonsoir') + '&nbsp;!</p>' +
      '<p class="agent-hello-sub">Je suis l’assistant IA de ZkilZ. Que voulez-vous faire&nbsp;?</p>' +
      '<div class="agent-starts">' + starts.map(function (s, i) {
        return '<button type="button" class="agent-start" data-i="' + i + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[s[0]] + '</svg><b>' + s[1] + '</b>' +
          '<svg class="agent-start-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
      }).join('') + '</div>' +
      '<p class="agent-hello-alt">Ou posez votre question ci-dessous.</p>';
    h.querySelectorAll('.agent-start').forEach(function (b) { b.addEventListener('click', function () { ask(starts[+b.dataset.i][2]); }); });
    log.appendChild(h);
    return h;
  }
  function renderAll() {
    log.innerHTML = '';
    if (!state.messages.length) renderHello();
    else state.messages.forEach(function (m) { render(m, false); });
    setChips(state.messages.length ? state.chips : []);
  }

  // Il réfléchit : une bulle avec trois points qui ondulent (CSS), l'avatar
  // de l'en-tête lève la tête, un arc tourne autour de lui.
  var typing = null;
  function setStatus(word) { statusEl.textContent = word ? word.charAt(0).toUpperCase() + word.slice(1) : 'Assistant IA de ZkilZ'; }
  function showTyping(on) {
    if (on) {
      typing = document.createElement('div');
      typing.className = 'agent-msg agent-msg--in agent-typing';
      typing.innerHTML = '<p aria-hidden="true"><i></i><i></i><i></i></p>';
      log.appendChild(typing);
      scrollLog();
      if (!reduce) gsap.from(typing, { y: 8, opacity: 0, duration: .3, ease: 'power3.out' });
      setStatus('réfléchit…');
      panel.classList.add('is-thinking');
      mood('think');
    } else if (typing) {
      typing.remove(); typing = null;
      panel.classList.remove('is-thinking');
      setStatus();
    }
  }

  // =========================================================================
  // CONVERSATION
  // =========================================================================
  var busy = false;
  function reply(ans) {
    showTyping(false);
    var m = { role: 'assistant', content: ans.reply, links: ans.links || [] };
    state.messages.push(m);
    mood('talk');
    var chips = ans.raw ? (ans.chips || []) : withLead(ans.chips || ans.suggestions || []);
    state.chips = chips;
    render(m, true, function () { setChips(chips); mood('idle'); busy = false; save(); scrollLog(); });
    save();
  }

  // Préparer le message de contact : type de projet, puis une phrase
  var TYPES = ['Site', 'Application', 'Logiciel', 'Conseil', 'Réseaux sociaux, publicité, Google'];
  function flowStep(text) {
    var f = state.flow;
    if (f.step === 'type') {
      var t = fold(text);
      f.types = TYPES.filter(function (x) { return t.indexOf(fold(x).split(' ')[0].slice(0, 5)) > -1; });
      if (/plusieurs|tout/.test(t)) f.types = TYPES.slice();
      f.step = 'desc';
      return { reply: "Noté. En une phrase : que faites-vous, et qu'attendez-vous du projet ?", chips: [], raw: true };
    }
    f.desc = text;
    state.flow = null;
    fillContact(f.types || [], f.desc);
    return { reply: "C'est prêt : j'ai rempli votre demande dans le formulaire. Il reste votre nom et votre email.",
      links: [{ label: 'Aller au formulaire', href: 'contact.html#contact' }], chips: [], raw: true };
  }
  function fillContact(types, desc) {
    var cf = document.getElementById('contactForm');
    // pas de formulaire sur cette page : il est prérempli sur la page Contact
    if (!cf) {
      try { sessionStorage.setItem('skz-prefill', JSON.stringify({ types: types, desc: desc })); } catch (e) {}
      setTimeout(function () { location.href = 'contact.html#contact'; }, 1400);
      return;
    }
    cf.querySelectorAll('input[name="type"]').forEach(function (c) { c.checked = types.indexOf(c.value) > -1; });
    var ta = cf.querySelector('textarea[name="message"]');
    if (ta) ta.value = desc;
    setTimeout(function () {
      goTo('#contact');
      setTimeout(function () { var n = cf.querySelector('input[name="name"]'); n && n.focus({ preventScroll: true }); }, 1300);
    }, 900);
  }

  function ask(text) {
    text = String(text || '').trim();
    if (!text || busy) return;
    busy = true;
    var hello = log.querySelector('.agent-hello');
    if (hello) hello.remove();
    var m = { role: 'user', content: text };
    state.messages.push(m);
    render(m, true);
    setChips([]);
    input.value = ''; send.disabled = true;
    showTyping(true);
    var wait = 500 + Math.random() * 400;

    if (text === LEAD) {
      state.flow = { step: 'type' };
      return setTimeout(function () { reply({ reply: "Avec plaisir, deux questions. Votre projet, c'est plutôt… ?", chips: ['Site', 'Application', 'Logiciel', 'Conseil', 'Réseaux sociaux, publicité, Google', 'Plusieurs'], raw: true }); }, wait);
    }
    if (state.flow) return setTimeout(function () { reply(flowStep(text)); }, wait);

    if (ENDPOINT) {
      var history = state.messages.slice(-7, -1).map(function (x) { return { role: x.role, content: x.content }; });
      var ctrl = window.AbortController ? new AbortController() : null;
      var t0 = Date.now();
      var timer = setTimeout(function () { ctrl && ctrl.abort(); }, 12000);
      fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: text, history: history, page: PAGE }), signal: ctrl && ctrl.signal })
        .then(function (r) {
          // pas de serveur derrière (hébergement statique) : réponses de secours jusqu'au prochain chargement
          if (r.status === 404 || r.status === 405) ENDPOINT = '';
          return r.json().then(function (d) {
            if (!d.reply) { if (window.console) console.warn('[assistant] IA indisponible :', r.status, d.error || ''); throw new Error(); }
            return d;
          });
        })
        .then(function (d) {
          clearTimeout(timer);
          var loc = localAnswer(text);
          var chips = d.suggestions && d.suggestions.length ? d.suggestions : loc.chips;
          // laisser à la bulle « réfléchit » le temps d'être vue
          setTimeout(function () { reply({ reply: d.reply, links: d.links || [], chips: chips }); }, Math.max(0, 450 - (Date.now() - t0)));
        })
        .catch(function () { clearTimeout(timer); reply(localAnswer(text)); });
      return;
    }
    setTimeout(function () { reply(localAnswer(text)); }, wait);
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
  input.addEventListener('input', function () { send.disabled = !input.value.trim(); });
  document.getElementById('agentReset').addEventListener('click', function () {
    if (busy) return;
    state = { messages: [], chips: [], flow: null }; save(); renderAll();
    if (!reduce) gsap.from(log.querySelectorAll('.agent-hello > *, .agent-start'), { y: 10, opacity: 0, duration: .4, stagger: .04, ease: 'power3.out' });
  });

  function goTo(id) {
    var el = document.querySelector(id);
    if (!el) return;
    if (window.skzScrollTo) window.skzScrollTo(el); else el.scrollIntoView({ behavior: 'smooth' });
  }

  // =========================================================================
  // OUVRIR / FERMER : la fenêtre se déplie depuis la bulle
  // =========================================================================
  var open = false, small = window.matchMedia('(max-width: 640px)');
  function openPanel() {
    if (open) return;
    open = true;
    hideTip(true);
    fab.setAttribute('aria-expanded', 'true');
    fab.classList.add('is-open');
    panel.hidden = false;
    panel.setAttribute('aria-hidden', 'false');
    if (small.matches) document.documentElement.style.overflow = 'hidden';
    if (!log.children.length) renderAll();
    if (!reduce) {
      gsap.fromTo(panel, small.matches ? { yPercent: 100 } : { y: 24, scale: .94, opacity: 0, transformOrigin: '100% 100%' },
        small.matches ? { yPercent: 0, duration: .55, ease: 'expo.out' } : { y: 0, scale: 1, opacity: 1, duration: .5, ease: 'expo.out' });
      gsap.from(log.querySelectorAll('.agent-hello > *, .agent-start'), { y: 10, opacity: 0, duration: .4, stagger: .04, ease: 'power3.out', delay: .1 });
      mood('idle');
    }
    setTimeout(function () { if (fine) input.focus({ preventScroll: true }); }, reduce ? 0 : 450);
    // l'accueil se lit depuis le haut ; une conversation, depuis le dernier message
    if (log.querySelector('.agent-hello')) log.scrollTop = 0; else scrollLog();
  }
  function close() {
    if (!open) return;
    open = false;
    fab.setAttribute('aria-expanded', 'false');
    fab.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
    document.documentElement.style.overflow = '';
    var done = function () { panel.hidden = true; gsap && gsap.set(panel, { clearProps: 'all' }); };
    if (reduce) { done(); return; }
    gsap.to(panel, small.matches ? { yPercent: 100, duration: .35, ease: 'power2.in', onComplete: done } : { y: 16, scale: .96, opacity: 0, duration: .25, ease: 'power2.in', onComplete: done });
    fab.focus({ preventScroll: true });
  }
  fab.addEventListener('click', function () { open ? close() : openPanel(); });
  document.getElementById('agentClose').addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) close(); });

  // =========================================================================
  // LE MARTIN-PÊCHEUR DANS SA PASTILLE
  // =========================================================================
  var talkTl = null;
  function mood(m) {
    if (reduce) return;
    if (talkTl) { talkTl.kill(); talkTl = null; }
    gsap.killTweensOf(peekHead);
    if (m === 'think') {
      // il lève les yeux et se balance doucement
      gsap.to(peekHead, { rotation: -10, y: 1, duration: .45, ease: 'power2.out' });
      talkTl = gsap.timeline({ repeat: -1, yoyo: true, delay: .45 }).to(peekHead, { rotation: -4, duration: .9, ease: 'sine.inOut' });
    } else if (m === 'talk') {
      // il parle : petits hochements au rythme de l'écriture
      gsap.to(peekHead, { rotation: 0, duration: .25, ease: 'power2.out' });
      talkTl = gsap.timeline({ repeat: -1 }).to(peekHead, { y: -2, duration: .16, ease: 'sine.out' }).to(peekHead, { y: 0, duration: .2, ease: 'sine.in' });
    } else {
      gsap.to(peekHead, { rotation: 0, y: 0, duration: .5, ease: 'power3.out' });
    }
  }
  function blink(img) {
    if (!blinkSrc || reduce || !img) return;
    var orig = img.getAttribute('src');
    if (orig !== avatarSrc) return;
    img.src = blinkSrc;
    setTimeout(function () { img.src = orig; }, 130);
  }

  if (!reduce) {
    // Entrée : la pastille arrive, l'oiseau hoche la tête
    gsap.timeline({ delay: 1.6 })
      .fromTo(fab, { y: 30, opacity: 0, scale: .8 }, { y: 0, opacity: 1, scale: 1, duration: .8, ease: 'back.out(1.8)' })
      .fromTo(head, { rotation: -10, y: 6 }, { rotation: 0, y: 0, duration: .7, ease: 'power3.out' }, .2);
    // Au repos : il cligne des yeux, penche la tête, de temps en temps
    (function loop() {
      setTimeout(function () {
        if (!document.hidden) {
          if (open && !busy) blink(peekHead);
          else if (!fab.matches(':hover')) {
            blink(head);
          }
        }
        loop();
      }, 3800 + Math.random() * 3200);
    })();
    if (fine) {
      fab.addEventListener('pointerenter', function () { if (!open) gsap.to(head, { rotation: -6, y: -2, duration: .35, ease: 'power3.out' }); });
      fab.addEventListener('pointerleave', function () { gsap.to(head, { rotation: 0, y: 0, duration: .45, ease: 'power3.out' }); });
    }
  }

  // =========================================================================
  // PHRASES CONTEXTUELLES à l'arrivée sur une section clé
  // =========================================================================
  var HINTS = {
    services: 'Une question sur un service ? Demandez-moi.',
    realisation: 'Envie d’un site comme celui-ci ? Je vous explique.',
    travaux: 'Vous ne savez pas par quel service commencer ? Je vous aide.',
    questions: 'Votre question n’est pas dans la liste ? Posez-la-moi.',
    contact: 'Je peux préparer votre demande avec vous.'
  };
  var shown = 0, muted = false, tipTimer = null, lastTip = 0;
  try { muted = sessionStorage.getItem('skz-agent-tips') === 'off'; } catch (e) {}
  function showTip(text) {
    if (!text || muted || open || shown >= 3 || Date.now() - lastTip < 15000) return;
    shown++; lastTip = Date.now();
    tip.hidden = false;
    tipText.textContent = text;
    if (!reduce) {
      gsap.fromTo(tip, { scale: .9, opacity: 0, y: 8 }, { scale: 1, opacity: 1, y: 0, duration: .45, ease: 'power3.out' });
      gsap.timeline().to(head, { y: -4, rotation: -6, duration: .25, ease: 'power2.out' }).to(head, { y: 0, rotation: 0, duration: .5, ease: 'power3.out' });
    }
    clearTimeout(tipTimer);
    tipTimer = setTimeout(function () { hideTip(); }, 7000);
  }
  function hideTip(fast) {
    clearTimeout(tipTimer);
    if (tip.hidden) return;
    if (reduce || fast) { tip.hidden = true; return; }
    gsap.to(tip, { scale: .6, opacity: 0, x: 16, duration: .3, ease: 'power2.in', onComplete: function () { tip.hidden = true; } });
  }
  tip.querySelector('.agent-tip-x').addEventListener('click', function (e) {
    e.stopPropagation(); muted = true; hideTip();
    try { sessionStorage.setItem('skz-agent-tips', 'off'); } catch (er) {}
  });
  tip.addEventListener('click', function () { openPanel(); });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        setTimeout(function () { showTip(HINTS[en.target.id]); }, 900);
      });
    }, { threshold: .35 });
    Object.keys(HINTS).forEach(function (id) { var s = document.getElementById(id); s && io.observe(s); });
  }

  // arrivée sur la page Contact avec un message préparé par l'assistant
  (function () {
    var cf = document.getElementById('contactForm'), p = null;
    if (!cf) return;
    try { p = JSON.parse(sessionStorage.getItem('skz-prefill') || 'null'); sessionStorage.removeItem('skz-prefill'); } catch (e) {}
    if (!p) return;
    cf.querySelectorAll('input[name="type"]').forEach(function (c) { c.checked = (p.types || []).indexOf(c.value) > -1; });
    var ta = cf.querySelector('textarea[name="message"]');
    if (ta) ta.value = p.desc || '';
    setTimeout(function () { var n = cf.querySelector('input[name="name"]'); n && n.focus({ preventScroll: true }); }, 600);
  })();

  window.skzAgent = { open: openPanel, close: close, ask: function (q) { openPanel(); setTimeout(function () { ask(q); }, 500); } };
})();
