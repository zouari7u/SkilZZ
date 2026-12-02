/* ==========================================================================
   ZkilZ — scènes et animations de défilement (GSAP + ScrollTrigger + Lenis)
   Chaque section a son entrée, et quelque chose bouge doucement en
   continu : graduations qui tournent, eau qui ondule, oiseau qui
   respire. Tout s'arrête avec « réduire les animations ».
   ========================================================================== */
(function () {
  'use strict';
  if (!(window.gsap && window.ScrollTrigger)) return;
  gsap.registerPlugin(ScrollTrigger);
  // les pages n'ont pas toutes les mêmes sections : pas d'avertissement pour une cible absente
  gsap.config({ nullTargetWarn: false });
  // Recalcul des déclencheurs : un seul point d'entrée, regroupé. Chaque
  // recalcul coûte cher ; plusieurs demandes rapprochées n'en font qu'un.
  // (ScrollTrigger se recalcule déjà seul à la fin du chargement.)
  var refreshT = null;
  window.skzRefresh = function () {
    clearTimeout(refreshT);
    refreshT = setTimeout(function () { ScrollTrigger.refresh(); }, 180);
  };
  if (window.DrawSVGPlugin) gsap.registerPlugin(DrawSVGPlugin);
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var desktop = window.matchMedia('(min-width: 981px)').matches;
  var EASE = 'expo.out';
  var SPRING = 'elastic.out(1, .5)';
  var root = document.documentElement;
  function css(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }

  // --- Boucles en pause hors de l'écran ---------------------------------------
  // Une animation qui tourne en boucle ne coûte rien tant que sa zone est
  // hors de l'écran : elle s'arrête, et reprend là où elle en était.
  function onScreen(el, tweens) {
    tweens = tweens.filter(Boolean);
    if (!el || !tweens.length || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es) {
      var on = es[0].isIntersecting;
      tweens.forEach(function (tw) { if (on) tw.resume(); else tw.pause(); });
    }, { rootMargin: '120px 0px' }).observe(el);
  }
  window.SKZ = window.SKZ || {};
  window.SKZ.onScreen = onScreen;
  // Position de défilement partagée : mise à jour une fois par image par le
  // défilement doux (ou l'évènement natif) ; les scripts du décor la lisent
  // sans forcer le navigateur à recalculer la page (window.scrollY le fait).
  window.SKZ.y = window.scrollY;
  window.addEventListener('scroll', function () { if (!lenis) window.SKZ.y = window.scrollY; }, { passive: true });

  // --- Défilement doux -------------------------------------------------------
  var lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    lenis.on('scroll', function (l) { window.SKZ.y = l.scroll; ScrollTrigger.update(); });
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }
  window.SKZ.lenis = lenis;
  // Défilement vers un élément (utilisé aussi par l'agent)
  window.skzScrollTo = function (el) {
    if (lenis) lenis.scrollTo(el, { offset: el.id === 'top' ? 0 : -96, duration: 1.4 });
    else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };
  // En bas de page, la bulle de l'assistant s'efface pour ne pas cacher la barre du bas
  var fbot = document.querySelector('.footer-bottom');
  if (fbot && 'IntersectionObserver' in window) new IntersectionObserver(function (es) {
    document.body.classList.toggle('at-foot', es[0].isIntersecting);
  }).observe(fbot);
  // Haut de page (pied de page)
  var toTop = document.getElementById('toTop');
  // visible dès qu'on n'est plus tout en haut
  if (toTop) {
    var topOn = null;
    var topCheck = function () { var on = (window.SKZ && SKZ.y != null ? SKZ.y : window.scrollY) > 60; if (on !== topOn) { topOn = on; toTop.classList.toggle('is-on', on); } };
    window.addEventListener('scroll', topCheck, { passive: true });
    topCheck();
  }
  if (toTop) toTop.addEventListener('click', function () {
    if (lenis) lenis.scrollTo(0, { duration: 1.6 });
    else window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  });
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      var el = id.length > 1 && document.querySelector(id);
      if (!el) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(el, { offset: id === '#top' ? 0 : -96, duration: 1.4 });
      else el.scrollIntoView();
    });
  });

  // --- Questions : ouverture en hauteur mesurée ------------------------------
  document.querySelectorAll('.qa').forEach(function (d) {
    var body = d.querySelector('.qa-body');
    d.querySelector('summary').addEventListener('click', function (e) {
      e.preventDefault();
      if (reduce) { d.open = !d.open; return; }
      if (d.open) {
        gsap.to(body, { height: 0, opacity: 0, duration: .4, ease: 'power3.inOut', onComplete: function () { d.open = false; gsap.set(body, { clearProps: 'height,opacity' }); window.skzRefresh(); } });
      } else {
        d.open = true;
        gsap.from(body, { height: 0, opacity: 0, duration: .55, ease: EASE, onComplete: function () { gsap.set(body, { clearProps: 'height,opacity' }); window.skzRefresh(); } });
        gsap.from(body.querySelector('p'), { y: 14, duration: .6, ease: EASE });
      }
    });
  });

  // --- Formulaire ------------------------------------------------------------
  // Message envoyé : l'oiseau du contact monte d'un coup d'aile
  function contactHop() {
    if (reduce) return;
    var b = document.getElementById('contactBird');
    if (b) gsap.timeline()
      .to(b, { y: -70, x: 30, rotation: -8, duration: .45, ease: 'power2.out' })
      .to(b, { y: 0, x: 0, rotation: 0, duration: 1, ease: 'elastic.out(1, .5)' });
    if (window.SKZBird) window.SKZBird.celebrate();
  }
  // il plane doucement en attendant
  var cb = document.getElementById('contactBird');
  if (cb && !reduce) onScreen(cb, [gsap.to(cb, { yPercent: -6, duration: 2.2, ease: 'sine.inOut', yoyo: true, repeat: -1 })]);
  var form = document.getElementById('contactForm');
  if (form) {
    var status = form.querySelector('.form-status');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) {
        status.textContent = 'Indiquez votre nom et une adresse email valide.';
        if (!reduce) gsap.fromTo(form, { x: -10 }, { x: 0, duration: .7, ease: 'elastic.out(1, .3)' });
        return;
      }
      var data = new FormData(form);
      var endpoint = form.dataset.endpoint, email = form.dataset.email;
      if (endpoint) {
        status.textContent = 'Envoi en cours…';
        fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
          .then(function (r) { if (!r.ok) throw new Error(); status.textContent = 'Message envoyé. Le studio vous répond rapidement.'; form.reset(); contactHop(); })
          .catch(function () { status.textContent = "L'envoi a échoué. Réessayez dans un instant."; });
      } else if (email) {
        var body = 'Nom : ' + data.get('name') + '\nEmail : ' + data.get('email') + '\nProjet : ' + data.getAll('type').join(', ') + '\n\n' + (data.get('message') || '');
        window.location.href = 'mailto:' + email + '?subject=' + encodeURIComponent('Projet : ' + data.get('name')) + '&body=' + encodeURIComponent(body);
        contactHop();
      } else {
        status.textContent = "Le formulaire n'est pas encore relié à une adresse d'envoi.";
        contactHop();
      }
    });
  }

  if (reduce) {
    document.querySelectorAll('.svc').forEach(function (s) { s.classList.add('is-active'); });
    document.querySelectorAll('.dev--site').forEach(function (d) { d.classList.add('is-on'); });
    document.querySelectorAll('.step').forEach(function (s) { s.classList.add('is-on'); });
    var hs = document.getElementById('heroStage');
    if (hs) { hs.dataset.step = 3; hs.querySelectorAll('.ms, .ms-dot').forEach(function (m) { m.classList.add('is-on'); }); }
    gsap.set('.work-bubble', { scale: 1 });
    return;
  }

  // --- Découpage des titres en mots --------------------------------------------
  document.querySelectorAll('h2.split').forEach(function (h) {
    h.innerHTML = h.textContent.trim().split(/[ \t\n\r]+/).map(function (w) { return '<span class="wm"><span class="wi">' + w + '</span></span>'; }).join(' ');
  });

  // =========================================================================
  // HERO
  // =========================================================================
  var intro = gsap.timeline({ defaults: { ease: EASE } });
  intro
    .from('#heroTitle .wi', { yPercent: 115, rotation: 5, duration: 1.1, stagger: .055 }, .15)
    .fromTo('#heroMark', { '--mark': 0 }, { '--mark': 1, duration: 1.1, ease: 'elastic.out(1, .55)' }, .85)
    .from('[data-enter]', { y: 18, opacity: 0, duration: .9, stagger: .08 }, .55)
    .from('.ascent-ticks', { opacity: 0, duration: 1.6 }, .3)
    .from('.sc-sky', { opacity: 0, duration: 1 }, .2)
    .from('.sc-sun, .sc-halo', { y: 70, duration: 1.8, ease: 'power3.out' }, .3)
    .from('.sc-hill--far', { y: 60, duration: 1.4 }, .35)
    .from('.sc-hill--near', { y: 70, duration: 1.4 }, .45)
    .from('.sc-lake, .sc-shine', { y: 60, duration: 1.4 }, .5)
    .from('.sc-cloud', { x: -40, opacity: 0, duration: 1.6, stagger: .2 }, .6)
    .from('.ascent-water path', { opacity: 0, x: -30, duration: 1.2, ease: EASE }, .6)
    .from('.ascent-reed, .ascent-leaf, .sc-cat', { scaleY: 0, transformOrigin: '50% 100%', transformBox: 'fill-box', duration: .9, stagger: .06, ease: 'back.out(1.6)' }, .8)
    .fromTo('.site-frame', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut' }, .9)
    .fromTo('.ascent-guide', { strokeDashoffset: 600 }, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.out' }, .9)
    .from('.milestone', { scale: 0, transformOrigin: 'center', transformBox: 'fill-box', duration: .6, stagger: .15, ease: 'back.out(2.4)' }, 1.1)
    .from('.ms', { y: 12, opacity: 0, scale: .9, duration: .6, stagger: .12, ease: 'back.out(2)' }, 1.2);

  // L'eau ondule au pied du roseau, les nuages passent, les mouettes planent
  var heroLoops = [];
  heroLoops.push(gsap.timeline({ repeat: -1, repeatDelay: .4 })
    .fromTo('.ripple', { scale: .4, opacity: .7, svgOrigin: '118 408' }, { scale: 2.2, opacity: 0, duration: 2.4, stagger: 1.1, ease: 'power2.out' }));
  heroLoops.push(gsap.to('.ascent-water path', { x: -20, duration: 4, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
  heroLoops.push(gsap.to('.sc-shine path', { x: function (i) { return i % 2 ? 10 : -12; }, opacity: .4, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: .4 }));
  heroLoops.push(gsap.to('.sc-cloud', { x: function (i) { return i ? -26 : 34; }, duration: 9, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
  heroLoops.push(gsap.to('.sc-gull', { x: 18, y: -8, duration: 6, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: 1.2 }));
  heroLoops.push(gsap.to('.sc-gull', { scaleY: .55, transformOrigin: '50% 50%', transformBox: 'fill-box', duration: .5, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: .25 }));
  heroLoops.push(gsap.to('.ascent-reed, .ascent-leaf, .sc-cat', { rotation: 2.5, transformOrigin: '50% 100%', transformBox: 'fill-box', duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: .2 }));
  onScreen(document.getElementById('heroStage'), heroLoops);

  // Les trois étapes, au passage de l'oiseau (bird.js envoie « kf:ascent »)
  var hStage = document.getElementById('heroStage');
  if (hStage) {
    var guide = hStage.querySelector('#ascentPath');
    var ms = hStage.querySelectorAll('.ms'), dots = hStage.querySelectorAll('.ms-dot');
    // part du tracé où se trouve le 2e jalon
    var midAt = .5;
    if (guide && guide.getTotalLength) {
      var L = guide.getTotalLength(), bestD = 1e9;
      for (var s = 0; s <= 100; s++) {
        var q = guide.getPointAtLength(L * s / 100), dd = Math.hypot(q.x - 244, q.y - 298);
        if (dd < bestD) { bestD = dd; midAt = s / 100; }
      }
    }
    var step = 0, cursorTl = null;
    var setStep = function (n) {
      if (n <= step) return;
      step = n;
      hStage.dataset.step = n;
      for (var k = 0; k < 3; k++) { if (ms[k]) ms[k].classList.toggle('is-on', k < n); if (dots[k]) dots[k].classList.toggle('is-on', k < n); }
      if (ms[n - 1]) gsap.fromTo(ms[n - 1], { scale: 1 }, { scale: 1.12, duration: .18, yoyo: true, repeat: 1, ease: 'power2.out' });
      if (n === 3) {
        gsap.fromTo('.site-sparks path', { strokeDashoffset: 12, opacity: 1 }, { strokeDashoffset: -12, duration: .7, stagger: .05, ease: 'power2.out', delay: .1 });
        gsap.fromTo('.site', { scale: 1 }, { scale: 1.035, transformOrigin: '50% 100%', transformBox: 'fill-box', duration: .16, yoyo: true, repeat: 1, ease: 'power2.out' });
        // une fois en ligne, on s'en sert : le curseur va cliquer le bouton
        cursorTl = gsap.timeline({ repeat: -1, repeatDelay: 2.4, delay: 1.2 })
          .set('.site-cursor', { x: 470, y: 196, opacity: 0 })
          .to('.site-cursor', { opacity: 1, duration: .25 })
          .to('.site-cursor', { x: 364, y: 160, duration: 1.1, ease: 'power2.inOut' })
          .to('.site-el--btn', { scale: .9, transformOrigin: '50% 50%', transformBox: 'fill-box', duration: .1, yoyo: true, repeat: 1 })
          .to('.site-el--card', { y: -3, duration: .25, stagger: .08, yoyo: true, repeat: 1, ease: 'power2.out' }, '<')
          .to('.site-cursor', { x: 470, y: 120, opacity: 0, duration: .9, ease: 'power2.in' }, '+=.5');
        onScreen(hStage, [cursorTl]);
      }
    };
    document.addEventListener('kf:ascent', function (e) {
      var d = e.detail || {};
      if (d.p >= 0) setStep(1);
      if (d.p >= midAt) setStep(2);
      if (d.landed || d.skip) { setStep(1); setStep(2); setStep(3); }
    });
    // filet de sécurité : sans oiseau (image non chargée), la scène se termine seule
    setTimeout(function () { if (step < 3) { setStep(1); setTimeout(function () { setStep(2); setTimeout(function () { setStep(3); }, 700); }, 700); } }, 9000);

    // relief : chaque plan suit la souris à sa profondeur
    if (fine) {
      var layers = Array.prototype.map.call(hStage.querySelectorAll('.sc-layer'), function (el) {
        var d = parseFloat(el.dataset.depth) || 0;
        return { d: d, x: gsap.quickTo(el, 'x', { duration: 1.2, ease: 'power3' }), y: gsap.quickTo(el, 'y', { duration: 1.2, ease: 'power3' }) };
      });
      var mss = Array.prototype.map.call(ms, function (el, i) {
        return { d: 1 + i * .4, x: gsap.quickTo(el, 'x', { duration: 1, ease: 'power3' }) };
      });
      window.addEventListener('pointermove', function (e) {
        var nx = e.clientX / window.innerWidth - .5, ny = e.clientY / window.innerHeight - .5;
        layers.forEach(function (l) { l.x(-nx * l.d * .6); l.y(-ny * l.d * .3); });
        mss.forEach(function (c) { c.x(nx * 10 * c.d); });
      }, { passive: true });
    }
  }

  // Studio Moumous : le viseur entre en glissant, les métiers suivent
  if (document.querySelector('.moumous')) {
    gsap.from('.moumous-media .vf', { y: 40, rotation: -3, opacity: 0, duration: 1.1, ease: 'back.out(1.4)', scrollTrigger: { trigger: '.moumous', start: 'top 72%' } });
    gsap.from('.moumous-vert', { yPercent: 30, opacity: 0, duration: 1.2, ease: EASE, scrollTrigger: { trigger: '.moumous', start: 'top 72%' } });
  }

  // En quittant le hero : le texte remonte, la scène descend plus lentement
  gsap.to('.hero-copy', { yPercent: -14, opacity: .15, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('#heroStage', { yPercent: 12, scale: .94, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  // Bulles qui montent derrière la mascotte ; un clic les éclate
  var field = document.getElementById('bubbles');
  function spawn(first) {
    var b = document.createElement('span');
    b.className = 'bub';
    var s = 16 + Math.random() * 44;
    b.style.width = b.style.height = s + 'px';
    field.appendChild(b);
    var W = field.offsetWidth, H = field.offsetHeight;
    var x0 = Math.random() * (W - s), from = first ? Math.random() * H : H;
    gsap.set(b, { x: x0, y: from });
    var rise = gsap.fromTo(b, { opacity: 0 }, { y: -s, opacity: 1, duration: (13 + Math.random() * 9) * (from / H + .12), ease: 'none', onComplete: function () { b.remove(); spawn(false); } });
    var sway = gsap.to(b, { x: x0 + (Math.random() - .5) * 60, duration: 2.8 + Math.random() * 2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    b.addEventListener('pointerdown', function () {
      rise.kill(); sway.kill();
      var r = b.getBoundingClientRect();
      if (window.SKZ) window.SKZ.pop(r.left + r.width / 2, r.top + r.height / 2, r.width);
      gsap.to(b, { scale: 1.35, opacity: 0, duration: .14, ease: 'power2.out', onComplete: function () { b.remove(); } });
      setTimeout(function () { spawn(false); }, 1600);
    }, { once: true });
  }
  if (field) for (var i = 0; i < (window.innerWidth < 640 ? 4 : 8); i++) spawn(true);

  // =========================================================================
  // INDEX DES SERVICES : apparition légère au défilement
  // =========================================================================
  var stripItems = document.querySelectorAll('#strip .strip-item');
  if (stripItems.length) {
    gsap.from(stripItems, { y: 14, opacity: 0, duration: .7, stagger: .07, ease: EASE, scrollTrigger: { trigger: '#strip', start: 'top 90%' } });
  }

  // =========================================================================
  // TITRES DE SECTION : les mots montent dans leurs masques arrondis
  // =========================================================================
  document.querySelectorAll('.head').forEach(function (h) {
    var tl = gsap.timeline({ scrollTrigger: { trigger: h, start: 'top 85%' } });
    tl.from(h.querySelector('.label'), { y: 14, opacity: 0, duration: .7, ease: EASE })
      .from(h.querySelectorAll('.wi'), { yPercent: 115, rotation: 4, duration: 1, stagger: .06, ease: EASE }, .1);
  });

  // Carte Studio Moumous (téléphone, tablette) : son reel joue quand il est à l'écran
  document.querySelectorAll('.svc-art--video video').forEach(function (v) {
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es) {
      if (es[0].isIntersecting && getComputedStyle(v.parentElement).display !== 'none') { v.preload = 'auto'; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      else v.pause();
    }, { threshold: .3 }).observe(v);
  });

  // =========================================================================
  // SERVICES : les cartes défilent ; à droite, l'écran du service en cours
  // reste à l'écran, change de forme, s'anime, et l'oiseau se pose dessus
  // =========================================================================
  var svcs = gsap.utils.toArray('.svc');
  var stage = document.getElementById('svcStage');
  var devs = gsap.utils.toArray('.dev');
  var rollB = document.querySelectorAll('#stageRoll b');
  var svcIdx = -1, svcLive = false, devLoops = [];
  function bird() { return window.SKZBird; }

  // ce qui bouge dans chaque écran (en boucle tant qu'il est affiché)
  function siteLoop(d) {
    var tl = gsap.timeline({ repeat: -1, repeatDelay: .6, paused: true });
    tl.fromTo(d.querySelectorAll('.ds-nav > *, .ds-hero > *, .ds-cards span'), { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .06, ease: 'back.out(1.8)' })
      .fromTo(d.querySelector('.ds-cursor'), { x: 60, y: 40, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: .8, ease: 'power3.inOut' }, '+=.2')
      // vers le bouton, par translation (left/top recalculeraient la page à chaque image)
      .to(d.querySelector('.ds-cursor'), { x: function () { return -.48 * d.offsetWidth; }, y: function () { return -.23 * d.offsetHeight; }, duration: .7, ease: 'power3.inOut' })
      .to(d.querySelector('.ds-cursor'), { scale: .7, duration: .1, yoyo: true, repeat: 1 })
      .to(d.querySelector('.ds-btn'), { scale: .92, duration: .1, yoyo: true, repeat: 1 }, '<')
      .to(d.querySelector('.ds-btn'), { backgroundColor: '#0B3BA8', duration: .2 }, '<')
      .to({}, { duration: 1.6 })
      .to(d.querySelector('.ds-cursor'), { opacity: 0, duration: .3 })
      .set(d.querySelector('.ds-cursor'), { x: 0, y: 0 })
      .set(d.querySelector('.ds-btn'), { clearProps: 'backgroundColor' });
    return tl;
  }
  function appLoop(d) {
    var line = d.querySelector('.da-line'), area = d.querySelector('.da-area'), num = d.querySelector('#appNum'), o = { v: 1100 };
    var tl = gsap.timeline({ repeat: -1, repeatDelay: .8, paused: true });
    tl.fromTo(line, { drawSVG: '0%' }, { drawSVG: '100%', duration: 1.4, ease: 'power2.inOut' })
      .fromTo(area, { opacity: 0 }, { opacity: 1, duration: .8 }, '-=.8')
      .fromTo(o, { v: 1100 }, { v: 1284, duration: 1.4, ease: 'power2.out', onUpdate: function () { num.textContent = Math.round(o.v).toLocaleString('fr-FR'); } }, 0)
      .fromTo(d.querySelectorAll('.da-rows span'), { x: -16, opacity: 0 }, { x: 0, opacity: 1, duration: .5, stagger: .1, ease: 'back.out(1.7)' }, .3)
      .fromTo(d.querySelector('.da-toast'), { y: -30, opacity: 0, scale: .9 }, { y: 0, opacity: 1, scale: 1, duration: .5, ease: 'back.out(2)' }, '+=.4')
      .to(d.querySelector('.da-toast'), { y: -30, opacity: 0, duration: .4, ease: 'power2.in' }, '+=1.4');
    return tl;
  }
  // le reel de Studio Moumous : la vraie vidéo, lancée quand son écran est actif
  function reelLoop(d) {
    var v = d.querySelector('video');
    function play() { if (!v) return; if (v.preload === 'none') v.preload = 'auto'; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    return {
      pause: function () { if (v) v.pause(); return this; },
      restart: function () { if (v) { try { v.currentTime = 0; } catch (e) {} play(); } return this; },
      play: function () { play(); return this; }, resume: function () { play(); return this; },
      paused: function () { return !v || v.paused; }
    };
  }

  // Le paysage du cercle : à chaque étape les ambiances se fondent l'une
  // dans l'autre (CSS, classes is-navy / is-mono) et le soleil passe d'une
  // place à l'autre en suivant un arc, au lieu d'un changement d'image sec.
  // Seul le petit disque du soleil bouge : le paysage reste fixe, sinon le
  // navigateur recompose tout le cercle arrondi à chaque image.
  var srLand = stage && stage.querySelector('.stg-land');
  var srSun = stage && stage.querySelector('.stg-sun');
  // centre du soleil, en fraction du cercle, à chaque étape
  var SUN = [{ x: .315, y: .29 }, { x: .715, y: .27 }, { x: .56, y: .2 }];
  var srState = { sx: SUN[0].x, sy: SUN[0].y, arc: 0 };
  var srTween;
  function srRender() {
    // le soleil fait 27 % du cercle : xPercent est relatif à sa taille
    gsap.set(srSun, { xPercent: (srState.sx - .135) / .27 * 100, yPercent: (srState.sy - .135 - srState.arc) / .27 * 100, force3D: true });
  }
  function stageScene(i, instant) {
    if (!srLand) return;
    var to = SUN[i] || SUN[0];
    if (srTween) srTween.kill();
    if (instant || reduce) {
      srState.sx = to.x; srState.sy = to.y; srState.arc = 0; srRender(); return;
    }
    var from = { sx: srState.sx, sy: srState.sy }, k = { t: 0 };
    var lift = Math.min(.09, Math.abs(to.x - from.sx) * .22);
    srTween = gsap.to(k, {
      t: 1, duration: 1.25, ease: 'power2.inOut',
      onUpdate: function () {
        var t = k.t;
        srState.sx = from.sx + (to.x - from.sx) * t;
        srState.sy = from.sy + (to.y - from.sy) * t;
        srState.arc = Math.sin(Math.PI * t) * lift;
        srRender();
      }
    });
  }
  if (srLand) srRender();

  function setSvc(i) {
    if (i === svcIdx) return;
    var prev = svcIdx; svcIdx = i;
    svcs.forEach(function (s, k) { s.classList.toggle('is-active', k === i); });
    if (!stage) return;
    rollB.forEach(function (b) { b.style.transform = 'translateY(' + (-i * 100) + '%)'; });
    var t = svcs[i].dataset.tone;
    stage.classList.toggle('is-navy', t === 'navy');
    stage.classList.toggle('is-sky', t === 'sky');
    stage.classList.toggle('is-mono', t === 'mono');
    var dir = prev < 0 ? 1 : (i > prev ? 1 : -1);
    stageScene(i, prev < 0);
    if (prev >= 0) {
      devLoops[prev].pause();
      gsap.to(devs[prev], { yPercent: -18 * dir, rotation: -6 * dir, scale: .85, opacity: 0, duration: .45, ease: 'power2.in', overwrite: true, onComplete: function () { devs[prev].classList.remove('is-on'); } });
    }
    devs[i].classList.add('is-on');
    gsap.fromTo(devs[i], { yPercent: 22 * dir, rotation: 6 * dir, scale: .82, opacity: 0 }, { yPercent: 0, rotation: 0, scale: 1, opacity: 1, duration: .9, delay: prev >= 0 ? .18 : 0, ease: 'elastic.out(1, .65)', overwrite: true });
    devLoops[i].restart();
    // l'oiseau quitte l'ancien écran et se pose sur le nouveau
    // l'oiseau quitte l'écran qui s'en va et saute sur le nouveau (il suit sa
    // position pendant qu'il se met en place)
    if (svcLive && bird()) setTimeout(function () { if (svcLive) bird().perch(devs[i].querySelector('.perch-pt'), { lock: true, hop: prev >= 0 }); }, prev >= 0 ? 420 : 0);
  }

  if (desktop && stage) {
    devLoops = [siteLoop(devs[0]), appLoop(devs[1]), reelLoop(devs[2])];
    // la scène hors de l'écran : la vidéo du reel s'arrête
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) devLoops[2].pause(); else if (svcIdx === 2) devLoops[2].play();
    }).observe(stage);
    gsap.set(devs, { opacity: 0 });
    svcs.forEach(function (s, i) {
      ScrollTrigger.create({ trigger: s, start: 'top 58%', end: 'bottom 58%', onToggle: function (self) { if (self.isActive) setSvc(i); } });
      gsap.from(s.querySelectorAll('.svc-card > *'), { y: 26, opacity: 0, duration: .8, stagger: .06, ease: EASE, scrollTrigger: { trigger: s, start: 'top 78%' } });
    });
    // l'oiseau reste sur la scène tant qu'elle est à l'écran
    ScrollTrigger.create({
      trigger: '.svc-wrap', start: 'top 45%', end: 'bottom 70%',
      onToggle: function (self) {
        svcLive = self.isActive;
        if (!bird()) return;
        if (svcLive) { if (svcIdx < 0) setSvc(0); bird().perch(devs[svcIdx].querySelector('.perch-pt'), { lock: true }); }
        else bird().unlock();
      }
    });
    gsap.from('.stage-ring', { scale: .6, opacity: 0, duration: 1.2, ease: 'back.out(1.5)', scrollTrigger: { trigger: '.svc-wrap', start: 'top 75%', onEnter: function () { if (svcIdx < 0) setSvc(0); } } });
  } else {
    svcs.forEach(function (s) {
      s.classList.add('is-active');
      gsap.from(s.querySelectorAll('.svc-card > *'), { y: 24, opacity: 0, duration: .8, stagger: .05, ease: EASE, scrollTrigger: { trigger: s, start: 'top 80%' } });
      gsap.from(s.querySelector('.svc-art img, .svc-art video'), { y: 40, rotation: -6, opacity: 0, duration: 1.2, ease: 'back.out(1.6)', scrollTrigger: { trigger: s, start: 'top 85%' } });
    });
  }

  // =========================================================================
  // RÉALISATION : l'oiseau plonge dans le cercle, qui grandit jusqu'à
  // remplir l'écran, puis le site MM apparaît dedans
  // =========================================================================
  var pin = document.getElementById('workPin');
  if (pin) {
    var splash = document.createElement('span'); splash.className = 'work-ripple'; pin.appendChild(splash);
    // le plongeon est fait par l'oiseau de la page (bird.js) : il vise le
    // centre du cercle, le défilement pilote son piqué
    function circleCenter() { var r = pin.getBoundingClientRect(); return { x: r.left + r.width / 2 + window.scrollX, y: r.top + r.height / 2 + window.scrollY }; }
    function circleRadius() { return Math.max(window.innerWidth, window.innerHeight) * 1.7 * .06 / 2; }
    var dive = { p: 0 }, diving = false;
    function kf() { return window.SKZBird; }
    function diveOn() { if (!diving && kf()) { diving = true; kf().diveStart(circleCenter, circleRadius); kf().diveTo(dive.p); } }
    // à la sortie de l'eau, il va droit se poser sur la fenêtre du site (sans
    // attendre qu'elle ait fini d'apparaître pour la reconnaître)
    var landT = null;
    function diveOff() {
      if (diving && kf()) {
        diving = false; kf().diveEnd();
        clearTimeout(landT);
        landT = setTimeout(function () {
          var br = document.getElementById('caseBrowser'), r = br && br.getBoundingClientRect();
          if (r && r.top > 60 && r.top < window.innerHeight * .8 && kf() && !kf().isFlying()) kf().perch(br);
        }, 450);
      }
    }
    if (desktop) pin.parentNode.classList.add('work--sticky');
    var tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: desktop
        // bloc maintenu à l'écran par position: sticky (CSS .work--sticky) et non
        // par l'épinglage de ScrollTrigger : celui-ci passait le bloc en position
        // fixe d'un coup, ce que Chrome compte comme un décalage de mise en page
        ? { trigger: pin.parentNode, start: 'top top', end: 'bottom bottom', scrub: 1 }
        : { trigger: pin, start: 'top 85%', end: 'top 5%', scrub: 1 }
    });
    tl.fromTo('#workBubble', { scale: .06 }, { scale: 1, duration: 1, ease: 'power2.in' }, 0)
      // il pique en courbe vers le centre en battant des ailes, puis perce l'eau
      .to(dive, { p: 1, duration: .36, ease: 'none', onUpdate: function () { if (diving && kf()) kf().diveTo(dive.p); } }, 0)
      .fromTo(splash, { scale: .3, opacity: .9 }, { scale: 2.8, opacity: 0, duration: .32, ease: 'power2.out', immediateRender: false }, .34)
      .from('.case-copy > *', { y: 50, opacity: 0, duration: .4, stagger: .07, ease: 'power3.out' }, .75)
      .from('#caseBrowser', { y: 140, rotationX: 28, scale: .82, opacity: 0, duration: .6, ease: 'power3.out' }, .8)
      .from('#casePhone', { y: 220, rotation: 10, opacity: 0, duration: .6, ease: 'power3.out' }, .92)
      // le décor de la bulle : les ronds s'élargissent depuis le centre, le halo s'allume
      .fromTo('.wd-ring', { opacity: 0 }, { opacity: 1, duration: .5, stagger: .06, ease: 'power3.out' }, .55)
      .fromTo('.wd-glow, .wd-grid, .wd-star, .wd-aurora, .wd-rays, .wd-bubbles', { opacity: 0 }, { opacity: 1, duration: .4 }, .7);
    if (desktop) tl.to({}, { duration: .5 });
    // il vise dès que le cercle arrive à l'écran ; il ressort de l'eau quand
    // le site apparaît dans la bulle (et y replonge si on remonte)
    ScrollTrigger.create({
      trigger: pin, start: 'top 70%', end: function () { return tl.scrollTrigger.end; },
      onToggle: function (self) { if (self.isActive) { if (tl.progress() < .5) diveOn(); } else diveOff(); }
    });
    tl.eventCallback('onUpdate', function () {
      if (tl.progress() >= .5) diveOff();
      else if (tl.scrollTrigger && tl.scrollTrigger.isActive) diveOn();
    });
    // le décor de la bulle ne s'anime que lorsqu'elle est à l'écran
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { pin.classList.toggle('is-vis', es[0].isIntersecting); }).observe(pin);
    onScreen(document.getElementById('workPin'), [gsap.to('#casePhone', { yPercent: -3, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 }),
      gsap.to('#caseBrowser', { yPercent: -1.5, duration: 3.4, ease: 'sine.inOut', yoyo: true, repeat: -1 })]);
    // Survol : l'iPhone se soulève, le navigateur recule légèrement
    if (fine) {
      var cv = document.querySelector('.case-visual');
      cv.addEventListener('pointerenter', function () {
        gsap.to('#caseBrowser', { scale: .98, duration: .6, ease: EASE });
        gsap.to('#casePhone .iphone-screen', { scale: 1.02, duration: .6, ease: EASE });
      });
      cv.addEventListener('pointerleave', function () {
        gsap.to('#caseBrowser', { scale: 1, duration: .8, ease: EASE });
        gsap.to('#casePhone .iphone-screen', { scale: 1, duration: .8, ease: EASE });
      });
    }
  }

  // =========================================================================
  // MÉTHODE : la ligne se remplit, chaque étape s'allume en bulle
  // =========================================================================
  var steps = gsap.utils.toArray('.step');
  var lit = steps.map(function () { return false; });
  var vertical = !desktop;
  gsap.to('#stepsFill', {
    scaleX: 1, scaleY: 1, ease: 'none',
    scrollTrigger: {
      trigger: '#steps', start: vertical ? 'top 70%' : 'top 75%', end: vertical ? 'bottom 60%' : 'top 30%', scrub: .5,
      onUpdate: function (self) {
        steps.forEach(function (s, i) {
          var on = self.progress >= (i / Math.max(1, steps.length - 1)) * .96 + .02;
          if (on !== lit[i]) {
            lit[i] = on;
            s.classList.toggle('is-on', on);
            if (on && !s.dataset.rang) {
              // une seule onde, la première fois que l'étape s'allume
              s.dataset.rang = '1';
              var dot = s.querySelector('.step-dot');
              var ring = document.createElement('span');
              ring.className = 'step-ring';
              dot.appendChild(ring);
              gsap.fromTo(ring, { scale: 1, opacity: .7 }, { scale: 3.2, opacity: 0, duration: 1.1, ease: 'power2.out', onComplete: function () { ring.remove(); } });
              gsap.fromTo(dot, { scale: .6 }, { scale: 1, duration: .9, ease: 'elastic.out(1.2, .4)' });
            }
          }
        });
      }
    }
  });
  gsap.from('.step > :not(.step-dot)', { y: 26, opacity: 0, duration: .9, stagger: .06, ease: EASE, scrollTrigger: { trigger: '#steps', start: 'top 78%' } });

  // =========================================================================
  // QUESTIONS
  // =========================================================================

  // =========================================================================
  // CONTACT : l'encart s'ouvre comme une bulle qui s'étire ; le fennec
  // saute dedans et regarde le bouton d'envoi
  // =========================================================================
  var panel = document.getElementById('contactPanel');
  if (panel) {
    gsap.fromTo(panel, { clipPath: 'inset(14% 10% 14% 10% round 240px)' }, { clipPath: 'inset(0% 0% 0% 0% round 32px)', ease: 'none', scrollTrigger: { trigger: panel, start: 'top 95%', end: 'top 35%', scrub: .6 } });
    gsap.from('.contact-copy > :not(img)', { y: 30, opacity: 0, duration: .9, stagger: .08, ease: EASE, scrollTrigger: { trigger: panel, start: 'top 60%' } });
    gsap.from('.form > *', { y: 24, opacity: 0, duration: .8, stagger: .06, ease: EASE, scrollTrigger: { trigger: panel, start: 'top 55%' } });
    // deux bulles dérivent dans l'encart
    [[.12, .62, 120], [.86, .12, 80]].forEach(function (p, i) {
      var s = document.createElement('div');
      s.className = 'soap'; s.setAttribute('aria-hidden', 'true');
      s.innerHTML = '<span class="soap-rim"></span><span class="soap-shine"></span>';
      s.style.cssText = 'width:' + p[2] + 'px;height:' + p[2] + 'px;left:' + (p[0] * 100) + '%;top:' + (p[1] * 100) + '%;opacity:.8;--soap-fill:rgba(255,255,255,.35)';
      panel.insertBefore(s, panel.firstChild);
      onScreen(panel, [gsap.to(s, { y: -20, x: i ? -14 : 14, duration: 3.6 + i, ease: 'sine.inOut', yoyo: true, repeat: -1 })]);
    });
  }

  // =========================================================================
  // PIED DE PAGE : le fennec passe la tête, les lettres montent en bulles
  // =========================================================================
  gsap.from('#footerWord > *', { yPercent: 110, scaleY: 1.3, rotation: 6, duration: 1.2, stagger: .07, ease: 'back.out(1.6)', scrollTrigger: { trigger: '#footerWord', start: 'top 95%' } });
  gsap.from('.footer-grid > *, .footer-bottom', { y: 20, opacity: 0, duration: .8, stagger: .1, ease: EASE, scrollTrigger: { trigger: '#footer', start: 'top 85%' } });

})();
