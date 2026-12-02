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

  // --- Studio : médaillons « Il monte » et « Il vise » ----------------------
  // Même planche (kf-vol.webp), même taille d'oiseau et même décor d'eau que
  // « Il plonge juste ». Les poses s'enchaînent comme sur le grand oiseau :
  // battements continus en montée, sur-place, posé qui respire et cligne.
  // Chaque boucle ne tourne que lorsque son médaillon est à l'écran.
  var VD_F = { perch: 0, perchUp: 1, up: 2, mid: 3, down: 4, down2: 5, level: 6, rise: 7, upFeet: 8, upAlt: 10, crouch: 11, dive: 15 };
  var VD_FLAP = ['up', 'mid', 'down', 'down2', 'upAlt', 'rise'];
  var VD_HOVER = ['upFeet', 'mid', 'down', 'mid'];
  function vdSprite(box) {
    var spr = box.querySelector('.vd-spr'), lid = box.querySelector('.vd-lid'), last = -1;
    return function (name) {
      var i = VD_F[name];
      if (i === last) return;
      last = i;
      spr.style.backgroundPosition = ((i % 4) / 3 * 100) + '% ' + (Math.floor(i / 4) / 3 * 100) + '%';
      // la paupière n'est juste que sur les poses de profil posées
      if (lid) lid.style.visibility = (name === 'perch' || name === 'crouch') ? '' : 'hidden';
    };
  }
  function vdBez(a, b, c, u) {
    var m = 1 - u;
    return { x: m * m * a.x + 2 * m * u * b.x + u * u * c.x, y: m * m * a.y + 2 * m * u * b.y + u * u * c.y,
      tx: 2 * m * (b.x - a.x) + 2 * u * (c.x - b.x), ty: 2 * m * (b.y - a.y) + 2 * u * (c.y - b.y) };
  }
  function vdWatch(el, tl) {
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) tl.play(); else tl.pause();
      }, { threshold: .15 }).observe(el);
    } else tl.play();
  }
  function vdBlink(lid) {
    return gsap.timeline().to(lid, { scaleY: 1, duration: .07, ease: 'none' }).to(lid, { scaleY: 0, duration: .1, ease: 'none' });
  }

  // Il monte : posé sur un roseau au ras de l'eau, il décolle et monte en
  // battant sans arrêt jusqu'en haut du médaillon, où il fait du sur-place.
  var sr = document.getElementById('studioRise');
  if (sr && window.gsap) {
    var srBird = sr.querySelector('.vd-bird'), srReed = sr.querySelector('.vd-reed');
    var srRip = sr.querySelector('.vd-ripple'), srLid = sr.querySelector('.vd-lid');
    var srFrame = vdSprite(sr);
    // coin haut gauche de l'oiseau (58 × 60) : pattes sur le haut du roseau
    var r0 = { x: 5, y: 32.5 }, r1 = { x: 30, y: 22 }, r2 = { x: 46, y: -1 };
    if (reduce) {
      srFrame('perch');
      gsap.set(srBird, { x: r0.x, y: r0.y });
    } else {
      var rs = { p: 0, t: 0, h: 0 };
      var srTl = gsap.timeline({ repeat: -1, paused: true })
        // 1. posé sur le roseau : il apparaît, respire, cligne
        .set(srRip, { scale: .2, opacity: 0 })
        .call(function () { srFrame('perch'); gsap.set(srBird, { x: r0.x, y: r0.y, rotation: 0, scale: 1, opacity: 0 }); gsap.set(srReed, { rotation: 0, scaleY: 1 }); })
        .to(srBird, { opacity: 1, duration: .4, ease: 'power2.out' })
        .add(vdBlink(srLid), '+=.45')
        .to(srBird, { y: r0.y + 1.2, duration: .16, ease: 'sine.inOut', yoyo: true, repeat: 1 }, '+=.2')
        // 2. il s'accroupit, le roseau plie sous lui
        .call(srFrame, ['crouch'], '+=.2')
        .to(srBird, { y: r0.y + 2.2, duration: .14, ease: 'power2.in' }, '<')
        .to(srReed, { rotation: 5, scaleY: .96, duration: .14, ease: 'power2.in' }, '<')
        // 3. décollage : le roseau se redresse en vibrant, rond dans l'eau
        .call(srFrame, ['perchUp'])
        .to(srReed, { rotation: 0, scaleY: 1, duration: 1.1, ease: 'elastic.out(1.2, .35)' })
        .fromTo(srRip, { scale: .2, opacity: .7 }, { scale: 1.4, opacity: 0, duration: .8, ease: 'power2.out' }, '<')
        // 4. montée en courbe, battements continus, corps qui penche vers le haut
        .fromTo(rs, { p: 0, t: 0 }, {
          p: 1, t: 1.35, duration: 1.35, ease: 'sine.inOut',
          onUpdate: function () {
            var b = vdBez(r0, r1, r2, rs.p);
            var ang = Math.max(-26, Math.min(0, Math.atan2(b.ty, b.tx) * 180 / Math.PI));
            var settle = rs.p > .8 ? (rs.p - .8) / .2 : 0;
            gsap.set(srBird, { x: b.x, y: b.y + (rs.p < .12 ? -2 * Math.sin(rs.p / .12 * Math.PI) : 0), rotation: ang * (1 - settle * settle) });
            if (rs.t > .06) srFrame(VD_FLAP[Math.floor(rs.t * 26) % VD_FLAP.length]);
          }
        }, '<.04')
        // 5. tout en haut : sur-place, puis il s'efface en montant encore un peu
        .fromTo(rs, { h: 0 }, {
          h: 1, duration: 1.05, ease: 'none',
          onUpdate: function () {
            srFrame(VD_HOVER[Math.floor(rs.h * 14) % VD_HOVER.length]);
            gsap.set(srBird, { y: r2.y + Math.sin(rs.h * Math.PI * 4) * 1.6 });
          }
        })
        .to(srBird, { opacity: 0, duration: .45, ease: 'power1.in' }, '-=.4')
        .to({}, { duration: .5 });
      vdWatch(sr, srTl);
    }
  }

  // Il vise : posé sur une branche, il suit longtemps un poisson qui passe
  // sous l'eau (corps qui s'incline, clignements), puis plonge droit dessus.
  var sa = document.getElementById('studioAim');
  if (sa && window.gsap) {
    var saBird = sa.querySelector('.vd-bird'), saFish = sa.querySelector('.vd-fish');
    var saRip = sa.querySelector('.vd-ripple'), saLid = sa.querySelector('.vd-lid');
    var saBranch = sa.querySelector('.vd-branch');
    var saFrame = vdSprite(sa);
    var a0 = { x: 14, y: 7 };            // posé : pattes sur la branche
    var fishY = 104, fishEnd = 55;       // le poisson s'arrête sous le point d'impact
    if (reduce) {
      saFrame('perch');
      gsap.set(saBird, { x: a0.x, y: a0.y, rotation: 6 });
      gsap.set(saFish, { x: fishEnd, y: fishY, opacity: .4 });
    } else {
      var as = { p: 0 };
      // le corps pivote autour des pattes
      gsap.set(saBird, { transformOrigin: '56% 80%' });
      var saTl = gsap.timeline({ repeat: -1, paused: true })
        .set(saRip, { scale: .2, opacity: 0 })
        .call(function () {
          saFrame('perch');
          gsap.set(saBird, { x: a0.x, y: a0.y, rotation: 0, scale: 1, opacity: 0 });
          gsap.set(saFish, { x: 112, y: fishY, opacity: 0 });
        })
        .to(saBird, { opacity: 1, duration: .4, ease: 'power2.out' })
        // 1. il observe : le poisson entre par la droite et approche lentement
        .to(saFish, { opacity: .4, duration: .6, ease: 'none' }, '+=.1')
        .to(saFish, { x: 74, duration: 1.5, ease: 'sine.inOut' }, '<')
        .to(saBird, { rotation: 4, duration: .9, ease: 'sine.inOut' }, '<.4')
        .add(vdBlink(saLid), '<.3')
        // le poisson hésite, repart un peu en arrière : l'oiseau ne bouge pas
        .to(saFish, { x: 80, duration: .7, ease: 'sine.inOut' })
        .to(saBird, { y: a0.y + 1, duration: .16, ease: 'sine.inOut', yoyo: true, repeat: 1 }, '<.2')
        .to(saFish, { x: fishEnd, duration: 1.3, ease: 'sine.inOut' })
        .to(saBird, { rotation: 10, duration: 1.1, ease: 'sine.inOut' }, '<.1')
        .add(vdBlink(saLid), '<.5')
        // 2. il se ramasse sur la branche (qui plie un peu), puis plonge
        .call(saFrame, ['crouch'], '+=.15')
        .to(saBird, { y: a0.y + 2, duration: .14, ease: 'power2.in' }, '<')
        .to(saBranch, { rotation: 1.2, duration: .14, ease: 'power2.in' }, '<')
        .call(saFrame, ['dive'])
        .to(saBranch, { rotation: 0, duration: .9, ease: 'elastic.out(1.1, .35)' })
        .fromTo(as, { p: 0 }, {
          p: 1, duration: .42, ease: 'power2.in',
          onUpdate: function () {
            var u = as.p;
            gsap.set(saBird, {
              x: a0.x + (-8) * u, y: a0.y + 2 + 41 * u, rotation: 10 + 14 * Math.min(1, u * 1.6),
              scale: u > .7 ? 1 - .4 * ((u - .7) / .3) : 1,
              opacity: u > .8 ? Math.max(0, 1 - (u - .8) / .17) : 1
            });
          }
        }, '<')
        // 3. impact : rond dans l'eau, le poisson a disparu
        .to(saFish, { opacity: 0, duration: .12, ease: 'none' }, '-=.08')
        .fromTo(saRip, { scale: .2, opacity: .9 }, { scale: 1.5, opacity: 0, duration: .75, ease: 'power2.out' }, '<')
        .to({}, { duration: .6 });
      vdWatch(sa, saTl);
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
