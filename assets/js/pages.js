/* ==========================================================================
   ZkilZ — ce qui est commun aux pages intérieures
   · images pas encore générées : cadre « Image à venir » à leur place ;
   · apparition des blocs [data-reveal] au défilement ;
   · images des blocs texte + image : léger décalage au défilement ;
   · mosaïque de l'accueil : défilement continu, ralenti au survol.
   ========================================================================== */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- Images manquantes -----------------------------------------------------
  function missing(img) {
    var f = img.closest('.shot');
    if (f) f.classList.add('is-missing');
  }
  document.querySelectorAll('.shot img').forEach(function (img) {
    if (img.complete && img.naturalWidth === 0) missing(img);
    img.addEventListener('error', function () { missing(img); });
    img.addEventListener('load', function () { var f = img.closest('.shot'); if (f) f.classList.remove('is-missing'); });
  });

  // --- Vidéos des réalisations -------------------------------------------------
  // <video data-lazy> : rien n'est téléchargé tant que la vidéo est loin de
  // l'écran (sources en data-src, affiche en data-poster). Elle ne joue que
  // visible, s'arrête dès qu'elle sort de l'écran ou que l'onglet est caché.
  // « Réduire les animations » ou économiseur de données : l'affiche seule.
  var vids = [].slice.call(document.querySelectorAll('video[data-lazy]'));
  var watchVideo = function () {};   // pour les copies de la mosaïque, plus bas
  if (vids.length) {
    var saveData = !!(navigator.connection && navigator.connection.saveData);
    var still = reduce || saveData;
    // l'affiche, un peu avant que la vidéo arrive à l'écran
    var arm = function (v) {
      if (v._armed) return;
      v._armed = true;
      if (v.dataset.poster) v.poster = v.dataset.poster;
    };
    // le fichier vidéo, seulement au moment de jouer
    var play = function (v) {
      if (still || document.hidden) return;
      arm(v);
      if (!v._src) {
        v._src = true;
        v.querySelectorAll('source[data-src]').forEach(function (s) { s.src = s.dataset.src; });
        v.load();
      }
      var p = v.play();
      if (p && p.catch) p.catch(function () {});
    };
    if (!('IntersectionObserver' in window)) { vids.forEach(play); watchVideo = play; }
    else {
      var near = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { arm(e.target); near.unobserve(e.target); } });
      }, { rootMargin: '250px 0px' });
      var seen = new IntersectionObserver(function (es) {
        es.forEach(function (e) { e.target._vis = e.isIntersecting; if (e.isIntersecting) play(e.target); else e.target.pause(); });
      }, { threshold: .2 });
      watchVideo = function (v) { if (vids.indexOf(v) < 0) vids.push(v); near.observe(v); seen.observe(v); };
      vids.slice().forEach(watchVideo);
      document.addEventListener('visibilitychange', function () {
        vids.forEach(function (v) { if (document.hidden) v.pause(); else if (v._vis) play(v); });
      });
    }
  }

  // --- Mosaïque de l'accueil -------------------------------------------------
  // Chaque rangée glisse d'un seul bloc, piloté ici : sa position est
  // recalculée à chaque image, modulo la largeur d'une bande. Les bandes ne
  // peuvent donc pas se décaler entre elles, et le retour au début ne se voit
  // pas. (Avec une animation CSS par bande, une copie se décalait au
  // rebouclage et la rangée se vidait une seconde.)
  // Images chargées tout de suite : en différé, la copie qui entre arrivait vide.
  document.querySelectorAll('.collage img').forEach(function (img) { img.loading = 'eager'; });
  var rows = Array.prototype.map.call(document.querySelectorAll('.collage-row'), function (row) {
    return { el: row, rev: row.classList.contains('collage-row--rev'), w: 0, speed: 1, target: 1, x: 0, on: true };
  });
  // vitesse en px par seconde (une bande défile en ~60 s sur ordinateur)
  function pxPerSec(r) { return r.w / (r.rev ? 70 : 60); }
  function measure() {
    rows.forEach(function (r) {
      var tracks = r.el.querySelectorAll('.collage-track');
      var first = tracks[0];
      r.w = first.getBoundingClientRect().width;
      if (!r.w) return;
      // assez de copies pour couvrir l'écran plus une bande, quelle que soit la position
      var need = Math.ceil(window.innerWidth / r.w) + 1;
      for (var k = tracks.length; k < need; k++) {
        var c = first.cloneNode(true);
        c.setAttribute('aria-hidden', 'true');
        r.el.appendChild(c);
        c.querySelectorAll('video[data-lazy]').forEach(watchVideo);
      }
    });
  }
  if (rows.length && !reduce) {
    document.documentElement.classList.add('collage-js');
    measure();
    window.addEventListener('load', measure);
    // la largeur d'une bande change (image chargée, police, écran) : on remesure
    if ('ResizeObserver' in window) rows.forEach(function (r) { new ResizeObserver(measure).observe(r.el.querySelector('.collage-track')); });
    var mTimer = null;
    window.addEventListener('resize', function () { clearTimeout(mTimer); mTimer = setTimeout(measure, 150); });
    // une image qui finit de charger change la largeur des bandes
    document.querySelectorAll('.collage img').forEach(function (img) { if (!img.complete) img.addEventListener('load', measure); });
    rows.forEach(function (r) {
      r.el.addEventListener('pointerenter', function () { r.target = .25; });
      r.el.addEventListener('pointerleave', function () { r.target = 1; });
    });
    // hors de l'écran, on ne calcule rien
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { rows.forEach(function (r) { if (r.el === e.target) r.on = e.isIntersecting; }); }); });
      rows.forEach(function (r) { io.observe(r.el); });
    }
    var last = performance.now();
    (function tick(now) {
      var dt = Math.min(.1, (now - last) / 1000); last = now;
      rows.forEach(function (r) {
        if (!r.w || !r.on) return;
        r.speed += (r.target - r.speed) * Math.min(1, dt * 4);   // ralentit en douceur
        r.x = (r.x + pxPerSec(r) * r.speed * dt) % r.w;
        // à gauche : de 0 à -w ; à droite (rangée inverse) : de -w à 0
        var tx = r.rev ? r.x - r.w : -r.x;
        r.el.style.transform = 'translate3d(' + tx.toFixed(2) + 'px,0,0)';
      });
      requestAnimationFrame(tick);
    })(last);
  }

  if (!(window.gsap && window.ScrollTrigger) || reduce) return;
  gsap.registerPlugin(ScrollTrigger);

  // (apparitions des blocs et des images : assets/js/motion.js)

  // --- En-tête des pages : l'image entre en douceur ------------------------
  var hm = document.querySelector('.page-hero-media .shot, .page-hero-media img');
  if (hm) gsap.from(hm, { scale: .92, rotation: -2, opacity: 0, duration: 1.4, ease: 'expo.out', delay: .3 });

  // (ScrollTrigger se recalcule seul à la fin du chargement)
  // --- Studio : médaillon « Il plonge juste » (vrai plongeon battu) -----------
  // Même planche (kf-vol.webp) et même piqué en courbe que la transition MM
  // Fragrances : sur-place, battements orientés dans l'axe du plongeon,
  // ailes collées à l'entrée dans l'eau et rond dans l'eau. Ne tourne que
  // lorsqu'il est visible à l'écran.
  var sd = document.getElementById('studioDive');
  if (sd && window.gsap) {
    var sdBird = sd.querySelector('.vd-bird');
    var sdSpr = sd.querySelector('.vd-spr');
    var sdRip = sd.querySelector('.vd-ripple');
    var sdF = { up: 2, mid: 3, down: 4, down2: 5, level: 6, rise: 7, upFeet: 8, upAlt: 10 };
    var sdFlap = ['up', 'mid', 'down', 'down2', 'upAlt', 'rise'];
    var sdHover = ['upFeet', 'mid', 'down', 'mid'];
    var sdLast = -1;
    function sdFrame(name) {
      var i = sdF[name];
      if (i === sdLast) return;
      sdLast = i;
      sdSpr.style.backgroundPosition = ((i % 4) / 3 * 100) + '% ' + (Math.floor(i / 4) / 3 * 100) + '%';
    }
    var p0 = { x: 10, y: 12 }, p1 = { x: 52, y: 2 }, p2 = { x: 58, y: 74 };
    function sdPlace(u) {
      var mt = 1 - u;
      var x = mt * mt * p0.x + 2 * mt * u * p1.x + u * u * p2.x;
      var y = mt * mt * p0.y + 2 * mt * u * p1.y + u * u * p2.y;
      var tx = 2 * mt * (p1.x - p0.x) + 2 * u * (p2.x - p1.x);
      var ty = 2 * mt * (p1.y - p0.y) + 2 * u * (p2.y - p1.y);
      var ang = Math.atan2(ty, tx) * 180 / Math.PI;
      var blend = Math.min(1, u / .18);
      var th = -12 + (ang + 12) * (1 - (1 - blend) * (1 - blend));
      var sc = u > .72 ? 1 - .45 * ((u - .72) / .28) : 1;
      var op = u > .82 ? Math.max(0, 1 - (u - .82) / .16) : 1;
      gsap.set(sdBird, { x: x, y: y, rotation: th, scale: sc, opacity: op });
    }
    if (reduce) {
      sdFrame('down');
      sdPlace(.45);
    } else {
      var st = { h: 0, p: 0 };
      var sdTl = gsap.timeline({ repeat: -1, paused: true })
        // 1. apparition douce en sur-place, il vise l'eau
        .set(sdRip, { scale: .2, opacity: 0 })
        .call(function () { sdFrame('upFeet'); gsap.set(sdBird, { x: p0.x, y: p0.y, rotation: -12, scale: .92, opacity: 0 }); })
        .to(sdBird, { opacity: 1, scale: 1, duration: .35, ease: 'power2.out' })
        .to(st, {
          h: 1, duration: .85, ease: 'none',
          onUpdate: function () {
            var k = Math.floor(st.h * 12) % sdHover.length;
            sdFrame(sdHover[k]);
            gsap.set(sdBird, { y: p0.y + Math.sin(st.h * Math.PI * 4) * 2.5 });
          }
        }, '-=.15')
        // 2. plongeon en courbe avec vrais battements d'ailes orientés
        .fromTo(st, { p: 0 }, {
          p: 1, duration: .85, ease: 'power1.in',
          onUpdate: function () {
            var p = st.p;
            sdPlace(p);
            if (p >= .84) sdFrame('level');
            else sdFrame(sdFlap[Math.floor(p * 3.2 * sdFlap.length) % sdFlap.length]);
          }
        })
        // 3. rond dans l'eau à l'impact
        .fromTo(sdRip, { scale: .2, opacity: .9 }, { scale: 1.5, opacity: 0, duration: .75, ease: 'power2.out' }, '-=.16')
        .to({}, { duration: .55 });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) {
          if (es[0].isIntersecting) sdTl.play(); else sdTl.pause();
        }, { threshold: .15 }).observe(sd);
      } else { sdTl.play(); }
    }
  }

  // et chaque fois que la page change de hauteur (images, mosaïque, question
  // ouverte…) : sinon un déclencheur calculé sur l'ancienne hauteur peut ne
  // jamais être atteint, et l'élément reste à moitié animé
  if ('ResizeObserver' in window) {
    var stH = 0, stT = null;
    new ResizeObserver(function () {
      var h = document.body.offsetHeight;
      if (Math.abs(h - stH) < 4) return;
      if (!stH) { stH = h; return; }   // première mesure : rien n'a changé
      stH = h; if (window.skzRefresh) window.skzRefresh();
    }).observe(document.body);
  }
})();
