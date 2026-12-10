(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var story = document.querySelector('.story');
  if (!story) return;
  document.documentElement.classList.add('init');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (location.hash !== '#funktionen') window.scrollTo(0, 0);

  /* ---------- Telefon skalieren (Designgröße aus CSS: Desktop 280 x 606, Handy-Karte niedriger) ---------- */
  function design(ph) { return { w: ph.offsetWidth || 280, h: ph.offsetHeight || 606 }; }
  function fit() {
    document.querySelectorAll('.phone-fit').forEach(function (f) {
      var d = design(f.firstElementChild);
      var k = Math.min(f.clientWidth / d.w, f.clientHeight / d.h);
      f.firstElementChild.style.setProperty('--s', k);
      f.style.setProperty('--s', k);
    });
  }
  window.addEventListener('resize', fit);
  fit();

  /* ---------- Überschriften ---------- */
  // Standard: Wörter blenden ein und gleiten von unten in Position (40 ms Versatz).
  // Dazu pro Station höchstens ein gezielter Effekt. play() liefert die Dauer der
  // Titelanimation in ms, damit rechts immer genau 1 s danach begonnen wird.
  var FX = (function () {
    var STAGGER = 40, BASE = 650;
    var state = new WeakMap();
    function st(h) { var s = state.get(h); if (!s) { s = { timers: [], rafs: [] }; state.set(h, s); } return s; }
    function after(h, ms, fn) { st(h).timers.push(setTimeout(fn, reduce ? 0 : ms)); }
    function loop(h, ms, fn, end) {
      if (reduce) { fn(1); if (end) end(); return; }
      var t0 = performance.now(), s = st(h);
      (function tick(t) {
        var p = Math.min((t - t0) / ms, 1);
        fn(p);
        if (p < 1) s.rafs.push(requestAnimationFrame(tick)); else if (end) end();
      })(t0);
    }
    function chs(el) { return Array.prototype.slice.call(el.querySelectorAll('.ch')); }
    function baseTime(h) { return (h.querySelectorAll('.w').length - 1) * STAGGER + BASE; }
    function ease(p) { return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }

    // Station 1: erst „Schreiben“ löschen und neu tippen, direkt danach Wölbung über „suchen“.
    // Beides läuft nacheinander als ein Ablauf; danach Wiederholung alle 8 s.
    var DEL = 35, TYPE = 75, GAP = 220, LENS = 2400;
    function typeOnce(h, word, start) {
      var letters = chs(word);
      var caret = word.querySelector('.tcaret');
      if (!caret) { caret = document.createElement('i'); caret.className = 'tcaret'; word.appendChild(caret); }
      function caretTo(n) {
        var c = letters[n - 1];
        caret.style.left = n === 0 ? '0px' : (c.offsetLeft + c.offsetWidth) + 'px';
      }
      var t = start;
      after(h, t, function () { word.classList.add('typing'); caretTo(letters.length); });
      for (var i = letters.length; i > 0; i--) {
        (function (n) { after(h, t, function () { letters[n - 1].classList.add('off'); caretTo(n - 1); }); })(i);
        t += DEL;
      }
      t += GAP;
      letters.forEach(function (c, i) {
        after(h, t, function () { c.classList.remove('off'); caretTo(i + 1); });
        t += TYPE;
      });
      after(h, t + 150, function () { word.classList.remove('typing'); });
      return t + 150;
    }
    function lensOnce(h, word, start) {
      var letters = chs(word);
      after(h, start, function () {
        loop(h, LENS, function (p) {
          var q = p < .5 ? ease(p * 2) : ease((1 - p) * 2);
          var c = -1.8 + q * (letters.length + 2.6);
          letters.forEach(function (ch, i) {
            var d = i - c, k = Math.exp(-(d * d) / 1.6);
            ch.style.transform = 'scale(' + (1 + 0.3 * k).toFixed(3) + ')';
          });
        }, function () { letters.forEach(function (ch) { ch.style.transform = ''; }); });
      });
      return start + LENS;
    }
    function writeSearch(h, start) {
      var end = typeOnce(h, h.querySelector('.fx-type'), start);
      end = lensOnce(h, h.querySelector('.fx-lens'), end);
      return end;
    }
    function writeSearchLoop(h, start) {
      var end = writeSearch(h, start);
      (function again(at) { after(h, at, function () { writeSearch(h, 0); again(8000); }); })(end - start + 8000 + start);
      return end;
    }
    function rel(h, el) {
      var r = el.getBoundingClientRect(), o = h.getBoundingClientRect();
      return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height, cx: r.left - o.left + r.width / 2 };
    }
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function shuffle(arr) { for (var i = arr.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
    function anim(el, frames, ms, curve) {
      el.getAnimations().forEach(function (x) { x.cancel(); });
      return el.animate(frames, { duration: reduce ? 0 : ms, easing: curve || 'ease', fill: 'forwards' });
    }

    // Tagebuch: zufällige Puzzleschnipsel liegen verstreut und rasten in zufälliger Reihenfolge ein
    function cut(len, parts) {
      for (var tries = 0; tries < 200; tries++) {
        var out = [], left = len;
        for (var i = parts; i > 1; i--) {
          var lo = Math.max(2, left - 5 * (i - 1)), hi = Math.min(5, left - 2 * (i - 1));
          var k = lo + ((Math.random() * (hi - lo + 1)) | 0);
          out.push(k); left -= k;
        }
        if (left >= 2 && left <= 5) { out.push(left); return out; }
      }
      return [len];
    }
    function puzzle(h) {
      var ws = h.querySelectorAll('.w'), pieces = [];
      var split = Math.random() < .5 ? [3, 3] : [4, 2];
      [0, 1].forEach(function (wi) {
        var letters = chs(ws[wi]), at = 0;
        cut(letters.length, split[wi]).forEach(function (k) { pieces.push(letters.slice(at, at + k)); at += k; });
      });
      var box = h.getBoundingClientRect(), em = parseFloat(getComputedStyle(h).fontSize);
      var placed = [];
      pieces = pieces.map(function (ls) {
        var r0 = rel(h, ls[0]), r1 = rel(h, ls[ls.length - 1]);
        var p = { ls: ls, x: r0.x, y: r0.y, w: r1.x + r1.w - r0.x, h: r0.h };
        var best = null, bestGap = -1e9;
        for (var t = 0; t < 120; t++) {
          var dx = rnd(-p.x - em * 1.1, box.width - p.x - p.w + em * 1.1), dy = rnd(-1.25, 1.25) * em;
          var q = { x: p.x + dx, y: p.y + dy, w: p.w, h: p.h };
          // kleinster Abstand zu bereits gelegten Teilen (größer = besser)
          var gap = placed.reduce(function (m, o) {
            var gx = Math.max(o.x - (q.x + q.w), q.x - (o.x + o.w)), gy = Math.max(o.y - (q.y + q.h), q.y - (o.y + o.h));
            return Math.min(m, Math.max(gx, gy));
          }, 1e9);
          if (gap > bestGap) { bestGap = gap; best = { dx: dx, dy: dy, q: q }; }
          if (gap > em * .5) break;
        }
        placed.push(best.q);
        p.dx = best.dx; p.dy = best.dy; p.rot = rnd(6, 13) * (Math.random() < .5 ? -1 : 1);
        ls.forEach(function (c) {
          var r = rel(h, c);
          c.style.transformOrigin = (p.x + p.w / 2 - r.x) + 'px 50%';
          c.style.opacity = '0';
        });
        return p;
      });
      function tf(p, k, sc) {
        return 'translate(' + (p.dx * k).toFixed(1) + 'px,' + (p.dy * k).toFixed(1) + 'px) rotate(' + (p.rot * k).toFixed(1) + 'deg) scale(' + sc + ')';
      }
      pieces.forEach(function (p) {
        p.ls.forEach(function (c) { c.style.transform = tf(p, 1, 1); });
        after(h, rnd(0, 260), function () {
          p.ls.forEach(function (c) { anim(c, [{ opacity: 0, transform: tf(p, 1, .9) }, { opacity: 1, transform: tf(p, 1, 1) }], 260, 'ease-out'); });
        });
      });
      var t = 260 + 260 + 450;
      shuffle(pieces.slice()).forEach(function (p, i) {
        after(h, t + i * 180, function () {
          p.ls.forEach(function (c) {
            anim(c, [
              { opacity: 1, transform: tf(p, 1, 1) },
              { opacity: 1, transform: tf(p, 0, 1.07), offset: .78 },
              { opacity: 1, transform: tf(p, 0, 1) }
            ], 420, 'cubic-bezier(.45, 0, .25, 1)');
          });
        });
      });
      return t + (pieces.length - 1) * 180 + 420;
    }

    // Ziel: Reise Messung für Messung – Buchstabe für Buchstabe nach unten, Reset bis auf „D“,
    // nach oben, Reset, steinig geradeaus, dann gerade.
    var RISE = [.12, .1, .135, .11, .125, .1, .135, .12, .11, .125, .1, .135, .12, .1, .125, .11, .135, .12, .1];
    var STONY = [0, .11, -.08, .13, -.1, .07, -.12, .1, -.07, .12, -.09, .08, -.12, .1, -.08, .11, -.1, .07, -.09];
    var TICK = 45, POP = 190, HOLD_J = 300, FADE_J = 230;
    function stairFrom(n, dir) {
      var out = [0], y = 0;
      for (var i = 1; i < n; i++) { y += dir * RISE[i % RISE.length]; out.push(y); }
      return out;
    }
    function journey(h) {
      var letters = chs(h), n = letters.length;
      // Platz nach oben prüfen: Steht die Karte direkt über dem Titel (Handy), wird die Treppe
      // nur so steil, dass sie mit 10 px Abstand unter der Karte bleibt.
      var k = 1, card = document.querySelector('.story-phone .phone');
      if (card) {
        // Die Station scrollt evtl. noch ein: in ihrer Endlage messen (Oberkante der Station = Fensteroberkante)
        var cr = card.getBoundingClientRect(), hr = h.getBoundingClientRect();
        var shift = h.closest('.step').getBoundingClientRect().top;
        if (cr.bottom <= hr.top - shift + 1 && cr.left < hr.right && cr.right > hr.left) {
          var em = parseFloat(getComputedStyle(h).fontSize);
          var top = Math.min.apply(null, letters.map(function (c) { return c.getBoundingClientRect().top; })) - shift;
          var maxUp = -Math.min.apply(null, stairFrom(n, -1)) * em;
          k = Math.max(.5, Math.min(1, (top - cr.bottom - 10) / maxUp));
        }
      }
      var paths = [stairFrom(n, k), stairFrom(n, -k), letters.map(function (c, i) { return STONY[i % STONY.length]; })];
      var y = letters.map(function () { return 0; });
      function ty(v) { return 'translateY(' + v.toFixed(3) + 'em)'; }
      letters.forEach(function (c, i) { if (i) c.style.opacity = '0'; });
      var t = 0;
      paths.forEach(function (path, pi) {
        letters.forEach(function (c, i) {
          if (i === 0) return;
          after(h, t + (i - 1) * TICK, function () {
            y[i] = path[i];
            anim(c, [{ opacity: 0, transform: ty(path[i] - .2) }, { opacity: 1, transform: ty(path[i]) }], POP, 'cubic-bezier(.2, .9, .3, 1)');
          });
        });
        t += (n - 2) * TICK + POP + HOLD_J;
        if (pi < paths.length - 1) {
          after(h, t, function () {
            letters.forEach(function (c, i) { if (i) anim(c, [{ opacity: 1, transform: ty(y[i]) }, { opacity: 0, transform: ty(y[i]) }], FADE_J, 'ease-in'); });
          });
          t += FADE_J + 90;
        }
      });
      after(h, t, function () {
        letters.forEach(function (c, i) { if (i) anim(c, [{ opacity: 1, transform: ty(y[i]) }, { opacity: 1, transform: ty(0) }], 460, 'cubic-bezier(.2, .8, .2, 1)'); });
      });
      return t + 460;
    }

    // Trend: verstreute Buchstaben werden von einem unsichtbaren Begradiger
    // von links nach rechts glattgezogen (weicher Übergang statt Springen)
    var SWEEP = 950, LINE_GAP = 60, SWEEP_TOTAL = 0;
    function smooth(k) { return k * k * (3 - 2 * k); }
    function snap(h) {
      var letters = chs(h);
      var d = letters.map(function (ch, i) {
        var off = (Math.sin(i * 2.3) * .6 + Math.sin(i * .9 + 1) * .4) * .2;
        var rot = Math.sin(i * 1.7 + .5) * 3.5;
        ch.style.transform = 'translateY(' + off.toFixed(3) + 'em) rotate(' + rot.toFixed(1) + 'deg)';
        return { off: off, rot: rot };
      });
      var start = baseTime(h) + 150;
      // Zeilen ermitteln, dann eine Zeile nach der anderen glätten
      var lines = [];
      letters.forEach(function (c, i) {
        var r = rel(h, c), line = lines.filter(function (l) { return Math.abs(l.y - r.y) < r.h * .5; })[0];
        if (!line) { line = { y: r.y, idx: [] }; lines.push(line); }
        line.idx.push(i);
      });
      var W = parseFloat(getComputedStyle(h).fontSize) * 2.2;
      lines.forEach(function (line, li) {
        after(h, start + li * (SWEEP + LINE_GAP), function () {
          var xs = line.idx.map(function (i) { return rel(h, letters[i]).cx; });
          var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
          loop(h, SWEEP, function (p) {
            var e = .5 - .5 * Math.cos(Math.PI * p);
            var sx = x0 - W / 2 + e * (x1 - x0 + W);
            line.idx.forEach(function (i, j) {
              var k = smooth(Math.min(1, Math.max(0, (sx - xs[j] + W / 2) / W)));
              letters[i].style.transform = 'translateY(' + (d[i].off * (1 - k)).toFixed(3) + 'em) rotate(' + (d[i].rot * (1 - k)).toFixed(2) + 'deg)';
            });
          }, li === lines.length - 1 ? function () { h.classList.add('snap-go'); letters.forEach(function (c) { c.style.transform = ''; }); } : null);
        });
      });
      SWEEP_TOTAL = lines.length * SWEEP + (lines.length - 1) * LINE_GAP;
      return start + SWEEP_TOTAL;
    }

    // Alltag und Aktivitäten: „Alltag“ geht gemütlich im Schritt, „Aktivitäten“ ist ein Springseil
    // zwischen „A“ und „n“: Bogen unten → hinten (klein) → oben → vorne (groß), mit Schwerkraft.
    var TURN = 660, TURNS = 3, AMP = .6, DEPTH = .42, GRAV = .5, STEP_H = .14;
    function rope(h) {
      var walk = chs(h.querySelector('.fx-step')), rp = chs(h.querySelector('.fx-rope'));
      var n = rp.length, w = rp.map(function (c, i) { return Math.sin(Math.PI * i / (n - 1)); });
      var T = TURN * TURNS, start = baseTime(h);
      after(h, start, function () {
        loop(h, T, function (p) {
          var turns = p * TURNS, u = turns + .5;                 // Start oben über dem Kopf
          var th = 2 * Math.PI * u + GRAV * Math.sin(2 * Math.PI * u);  // unten schnell, oben langsam
          var env = smooth(Math.min(1, turns / .3)) * smooth(Math.min(1, (TURNS - turns) / .45));
          rp.forEach(function (c, i) {
            var k = w[i] * env;
            c.style.transform = 'translateY(' + (AMP * k * Math.cos(th)).toFixed(3) + 'em) scale(' + (1 - DEPTH * k * Math.sin(th)).toFixed(3) + ')';
          });
          var half = turns * 2, foot = Math.floor(half) % 2, f = half - Math.floor(half);
          var lift = Math.pow(Math.sin(Math.PI * f), 2) * STEP_H * env;
          walk.forEach(function (c, i) { c.style.transform = 'translateY(' + (i % 2 === foot ? -lift : 0).toFixed(3) + 'em)'; });
        }, function () { rp.concat(walk).forEach(function (c) { c.style.transform = ''; }); });
      });
      return start + T;
    }

    function play(h) {
      reset(h);
      h.offsetHeight;
      h.classList.add('run');
      var kind = h.dataset.fx, base = baseTime(h), total = base;
      if (kind === 's1') total = writeSearch(h, base);
      else if (kind === 'shine') total = puzzle(h);
      else if (kind === 'wave') total = journey(h);
      else if (kind === 'snap') total = snap(h);
      else if (kind === 'rope') total = rope(h);
      else if (kind === 'slam') total = (h.querySelectorAll('.w').length - 1) * 150 + 600;
      else if (h.querySelector('.fx-blurend')) total = base + 900;
      return reduce ? 0 : total;
    }
    function reset(h) {
      var s = st(h);
      s.timers.forEach(clearTimeout); s.rafs.forEach(cancelAnimationFrame);
      s.timers = []; s.rafs = [];
      h.classList.remove('run', 'snap-go');
      h.querySelectorAll('.typing').forEach(function (w) { w.classList.remove('typing'); });
      h.querySelectorAll('.w').forEach(function (w) { w.getAnimations().forEach(function (x) { if (x instanceof CSSTransition) return; x.cancel(); }); w._dx = 0; });
      chs(h).forEach(function (ch) {
        ch.getAnimations().forEach(function (x) { if (!(x instanceof CSSTransition)) x.cancel(); });
        ch.style.transform = ''; ch.style.opacity = ''; ch.style.transformOrigin = ''; ch.style.transition = ''; ch.style.removeProperty('--g');
        ch.classList.remove('off');
      });
    }
    function described(h) {}
    return { play: play, reset: reset, described: described };
  })();
  var heroTitle = document.querySelector('.hero-center h1');
  if (heroTitle) FX.play(heroTitle);

  /* ---------- Hilfen ---------- */
  var C = 314.2;
  var screens = story.querySelectorAll('.screen');
  var steps = story.querySelectorAll('.step');
  var timers = [];
  var current = 0;
  var started = false;
  var run = 0;
  var finished = 0;   // Station, deren Beschreibung steht
  var phase = 'none'; // text: Überschrift läuft, anim: Animation rechts, done: fertig

  function later(ms, fn) { timers.push(setTimeout(fn, reduce ? 0 : ms)); }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function screen(n) { return story.querySelector('.screen[data-screen="' + (n === 8 ? 7 : n) + '"]'); }
  function fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function count(el, from, to, ms, plain) {
    var f = plain ? function (v) { return Math.round(v).toString().replace('-', '−'); } : fmt;
    if (reduce) { el.textContent = f(to); return; }
    var t0 = performance.now();
    (function tick(t) {
      var p = Math.min((t - t0) / ms, 1);
      el.textContent = f(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }
  function ring(s, eaten, target) { s.querySelector('.r-fg').style.setProperty('--d', (eaten / target * C).toFixed(1)); }
  function macros(s, list) { s.querySelectorAll('.m-macro em').forEach(function (e, i) { e.style.setProperty('--w', list[i] + '%'); }); }
  function labels(s, l) { s.querySelectorAll('.mv').forEach(function (e, i) { e.textContent = l[i]; }); }
  function base(s) { s.className = 'm screen' + (s.classList.contains('active') ? ' active' : ''); }

  /* ---------- 1: Schreiben statt suchen ---------- */
  function resetOne(s) {
    base(s);
    s.querySelector('.type').textContent = '';
    s.querySelector('.r-num').textContent = '410';
    ring(s, 410, 2000);
    macros(s, [24, 13, 12]);
    labels(s, ['52 / 220 g', '9 / 70 g', '14 / 120 g']);
  }
  function playOne(s, done) {
    var el = s.querySelector('.type');
    var text = el.getAttribute('data-text');
    later(100, function () { s.classList.add('boxtap'); });
    later(350, function () { s.classList.remove('boxtap'); s.classList.add('open'); });
    later(650, function () {
      if (reduce) { el.textContent = text; s.classList.add('typed'); return; }
      var i = 0;
      (function next() {
        el.textContent = text.slice(0, ++i);
        if (i < text.length) timers.push(setTimeout(next, 30));
        else s.classList.add('typed');
      })();
    });
    later(1750, function () { s.classList.add('tap'); });
    later(1950, function () { s.classList.remove('tap'); s.classList.add('loading'); });
    later(2850, function () { s.classList.remove('loading'); s.classList.add('result'); });
    later(3650, function () { s.classList.add('tap'); });
    later(3900, function () {
      s.classList.remove('open', 'tap');
      ring(s, 1090, 2000);
      macros(s, [63, 44, 38]);
      labels(s, ['138 / 220 g', '31 / 70 g', '45 / 120 g']);
      count(s.querySelector('.r-num'), 410, 1090, 800);
    });
    later(4700, done);
  }

  /* ---------- 2: Intelligentes Tagebuch ---------- */
  function lists(s, day) {
    var o = {};
    s.querySelectorAll('.d-day[data-day="' + day + '"] .d-list').forEach(function (l) { o[l.dataset.meal] = l; });
    return o;
  }
  function setDay(s, day) {
    s.querySelectorAll('.d-days [data-d]').forEach(function (d) { d.classList.toggle('on', d.dataset.d === day); });
    s.classList.toggle('wed', day === 'mi');
  }
  function resetTwo(s) {
    base(s);
    setDay(s, 'do');
    s.querySelectorAll('.d-item.added').forEach(function (n) { n.remove(); });
    s.querySelectorAll('.d-item').forEach(function (n) { n.classList.remove('hl', 'lift', 'new'); n.style.transform = ''; n.style.transition = ''; });
    lists(s, 'do').a.appendChild(s.querySelector('#d-yog'));
  }
  function addItem(list, name, kcal) {
    var d = document.createElement('div');
    d.className = 'd-item added new hl';
    d.innerHTML = '<b>' + name + '</b><span>' + kcal + ' kcal</span>';
    list.appendChild(d);
    return d;
  }
  function flip(item, target) {
    var a = item.getBoundingClientRect();
    target.insertBefore(item, target.firstChild);
    var b = item.getBoundingClientRect();
    var scale = parseFloat(getComputedStyle(item.closest('.phone')).getPropertyValue('--s')) || 1;
    item.style.transition = 'none';
    item.style.transform = 'translateY(' + ((a.top - b.top) / scale) + 'px) scale(1.04)';
    item.offsetHeight;
    item.style.transition = 'transform .8s cubic-bezier(.2,.7,.2,1), box-shadow .3s ease, border-color .3s ease';
    item.style.transform = 'scale(1.04)';
  }
  function playTwo(s, done) {
    var doL = lists(s, 'do');
    var spaghetti, yog = s.querySelector('#d-yog'), curry = s.querySelector('#d-curry');
    later(100, function () { spaghetti = addItem(doL.m, 'Spaghetti Bolognese', 680); });
    later(1500, function () { spaghetti.classList.remove('hl'); yog.classList.add('hl'); });
    later(2200, function () { yog.classList.add('lift'); });
    later(2600, function () { flip(yog, doL.s); });
    later(3500, function () { yog.classList.remove('lift'); yog.style.transform = ''; });
    later(4200, function () { yog.classList.remove('hl'); setDay(s, 'mi'); });
    later(5100, function () { curry.classList.add('hl'); });
    later(5800, function () { s.classList.add('choice'); });
    later(6800, function () { s.classList.add('pick', 'taps'); });
    later(7400, function () { s.classList.remove('choice', 'pick', 'taps'); curry.classList.remove('hl'); setDay(s, 'do'); });
    later(8100, function () { addItem(doL.a, 'Hähnchencurry mit Reis', 720); });
    later(9300, function () { s.querySelectorAll('.d-item.hl').forEach(function (n) { n.classList.remove('hl'); }); done(); });
  }

  /* ---------- 3: Modi ---------- */
  function setMode(s, m) { s.querySelectorAll('.g-mode').forEach(function (e) { e.classList.toggle('on', e.dataset.mode === m); }); }
  function resetMode(s) { base(s); setMode(s, 'hold'); s.querySelector('.g-num').textContent = '2.200'; }
  function playMode(s, done) {
    var num = s.querySelector('.g-num');
    later(200, function () { setMode(s, 'lose'); count(num, 2200, 1700, 600); });
    later(1300, function () { setMode(s, 'hold'); count(num, 1700, 2200, 600); });
    later(2400, function () { setMode(s, 'gain'); count(num, 2200, 2600, 600); });
    later(3400, function () { setMode(s, 'lose'); count(num, 2600, 1850, 600); s.classList.add('plan'); });
    later(4700, function () { s.classList.add('pace'); count(num, 1850, 1700, 600); });
    later(5000, function () { s.classList.add('slide'); });
    later(5900, done);
  }

  /* ---------- 4: kcal Verlauf: Ziel, Messung, Durchschnitt ---------- */
  function resetThree(s) { base(s); s.querySelector('.k-num').textContent = '0'; }
  function playThree(s, done) {
    later(100, function () { s.classList.add('g1'); });
    later(500, function () { s.classList.add('go'); });
    later(1600, function () { s.classList.add('avg'); });
    later(2200, function () { s.classList.add('stat'); count(s.querySelector('.k-num'), 0, -3, 600, true); });
    later(2900, done);
  }

  /* ---------- 5: Gewicht ---------- */
  function playFour(s, done) {
    later(100, function () { s.classList.add('go'); });
    later(1500, function () { s.classList.add('fc'); });
    later(2700, done);
  }

  /* ---------- 6: Alltag und Sport ---------- */
  function resetFive(s) {
    base(s);
    s.querySelector('.r-hatch').style.setProperty('--h', 0);
    s.querySelector('.r-target').textContent = '2.000';
    ring(s, 1090, 2000);
    macros(s, [58, 44, 38]);
  }
  function playFive(s, done) {
    later(400, function () { s.classList.add('on'); });
    later(1200, function () { s.classList.add('home'); });
    later(1900, function () {
      ring(s, 1090, 2320);
      s.querySelector('.r-hatch').style.setProperty('--h', (320 / 2320 * C).toFixed(1));
      count(s.querySelector('.r-target'), 2000, 2320, 800);
      s.classList.add('bonus');
    });
    later(2900, done);
  }

  /* ---------- 7 und 8: Widgets, beim nächsten Scroll Drehung zur Uhr ---------- */
  // Ein Textblock für beide (.duo-text): der Titel bleibt stehen, nur der Untertitel wechselt.
  var duo = story.querySelector('.duo');
  var duoH = duo.querySelector('h2');
  var prevStep = 0;
  function resetSeven(s) {
    if (prevStep !== 8) base(s);          // von 8 zurück: Widgets bleiben stehen
    story.classList.remove('watch-on');
    duo.classList.remove('sub2');
  }
  function playSeven(s, done) {
    if (prevStep === 8) {                 // Uhr dreht zurück zum Handy, Untertitel zurück
      later(0, function () { duo.classList.add('sub1'); });
      later(700, done);
      return;
    }
    // leerer Startbildschirm -> Widgets nacheinander -> Untertitel -> Pause
    later(300, function () { s.classList.add('pop'); });
    later(300 + 4 * 300 + 600 + 200, function () { duo.classList.add('sub1'); });
    later(300 + 4 * 300 + 600 + 900, done);
  }
  function resetEight(s) { s.classList.add('pop'); }
  function playEight(s, done) {
    duo.classList.remove('sub1');
    story.classList.add('watch-on');
    later(0, function () { duo.classList.add('sub2'); });
    later(1000, done);
  }

  var resets = { 1: resetOne, 2: resetTwo, 3: resetMode, 4: resetThree, 5: base, 6: resetFive, 7: resetSeven, 8: resetEight };
  var players = { 1: playOne, 2: playTwo, 3: playMode, 4: playThree, 5: playFour, 6: playFive, 7: playSeven, 8: playEight };

  // Bildwechsel ohne Schwarzbild: Das bisherige Bild bleibt deckend darunter liegen,
  // bis das neue vollständig eingeblendet ist. Alle anderen sind sofort weg.
  var leaveTimer = null;
  function showScreen(s) {
    var prev = story.querySelector('.screen.active');
    clearTimeout(leaveTimer);
    screens.forEach(function (sc) {
      if (sc !== prev) sc.classList.remove('leaving');
      sc.classList.toggle('active', sc === s);
    });
    if (prev && prev !== s) {
      prev.classList.add('leaving');
      leaveTimer = setTimeout(function () { prev.classList.remove('leaving'); }, reduce ? 0 : 520);
    }
  }

  /* ---------- Ablauf je Station: Überschrift, Pause, Animation, Beschreibung ---------- */
  function activate(n) {
    if (n === current) return;
    prevStep = current;
    current = n;
    finished = 0;
    phase = 'text';
    run++;
    var myRun = run;
    clearTimers();
    var titleMs = 0;
    steps.forEach(function (st) {
      var on = +st.dataset.step === n;
      st.classList.toggle('active', on);
      st.classList.remove('described');
      var h = st.querySelector('h2');
      if (!h) return;
      if (on) titleMs = FX.play(h); else FX.reset(h);
    });
    var inDuo = n === 7 || n === 8, wasDuo = prevStep === 7 || prevStep === 8;
    if (!inDuo) {
      FX.reset(duoH); duoH.classList.remove('static');
      duo.classList.remove('sub1', 'sub2');
      story.classList.remove('watch-on');
    } else if (!wasDuo) {
      duo.classList.remove('sub1', 'sub2');
      if (n === 7) { duoH.classList.remove('static'); titleMs = FX.play(duoH); }
      else { FX.reset(duoH); duoH.classList.add('run', 'static'); }   // von unten zurück: Titel steht schon
    }
    var s = screen(n);
    var pause = titleMs;
    resets[n](s);
    showScreen(s);
    if (!started && !travelling) showStoryPhone();
    later(pause, function () {
      phase = 'anim';
      players[n](s, function () {
        if (myRun !== run) return;
        later(0, function () {
          if (myRun !== run) return;
          var stepEl = story.querySelector('.step[data-step="' + n + '"]');
          stepEl.classList.add('described');
          FX.described(stepEl.querySelector('h2'));
          finished = n;
          phase = 'done';
        });
      });
    });
  }
  function deactivate() {
    if (!current) return;
    current = 0;
    finished = 0;
    phase = 'none';
    run++;
    clearTimers();
    steps.forEach(function (st) { st.classList.remove('active', 'described'); var h = st.querySelector('h2'); if (h) FX.reset(h); });
    FX.reset(duoH); duoH.classList.remove('static'); duo.classList.remove('sub1', 'sub2');
  }

  var observer;
  function observe() {
    if (observer) observer.disconnect();
    var mobile = window.matchMedia('(max-width: 800px)').matches;
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) activate(+e.target.dataset.step); });
    }, { rootMargin: mobile ? '-70% 0px -25% 0px' : '-50% 0px -50% 0px' });
    steps.forEach(function (st) { observer.observe(st); });
  }
  window.matchMedia('(max-width: 800px)').addEventListener('change', observe);
  observe();

  new IntersectionObserver(function (entries) {
    if (entries[0].isIntersecting) deactivate();
  }, { rootMargin: '-50% 0px -50% 0px' }).observe(document.querySelector('.hero-full'));

  var end = document.querySelector('.end');
  new IntersectionObserver(function (entries) {
    story.classList.toggle('ended', entries[0].isIntersecting);
    if (entries[0].isIntersecting) deactivate();
  }, { rootMargin: '-40% 0px -40% 0px' }).observe(end);

  /* ---------- Handy vom Startscreen ---------- */
  // Im Startscreen ragt das Handy von unten ins Bild. Beim Weiterscrollen gleitet
  // es an seinen Platz in der ersten Station und wird dort zum echten Handy.
  var hero = document.querySelector('.hero-full');
  var storyPhone = story.querySelector('.story-phone');
  var storyFit = story.querySelector('.story-phone .phone-fit');
  var travel = document.createElement('div');
  var travelling = false, travelTimer = null;
  travel.className = 'travel';
  (function buildTravel() {
    var first = screen(1);
    resetOne(first);
    showScreen(first);
    var clone = storyFit.cloneNode(true);
    clone.querySelectorAll('.screen').forEach(function (sc) { if (sc.dataset.screen !== '1') sc.remove(); });
    travel.appendChild(clone);
    document.body.appendChild(travel);
  })();
  function sizes() {
    // ohne die Einblend-Verschiebung messen, damit Start und Ziel exakt passen
    var prevT = storyFit.style.transform, prevTr = storyFit.style.transition;
    storyFit.style.transition = 'none';
    storyFit.style.transform = 'none';
    var r = storyFit.getBoundingClientRect();
    var sp = storyPhone.getBoundingClientRect();
    storyFit.style.transform = prevT;
    storyFit.offsetHeight;
    storyFit.style.transition = prevTr;
    var vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var peek = Math.round(Math.min(r.height * 0.42, vh * 0.34));
    return {
      w: r.width, h: r.height,
      story: { x: r.left, y: r.top - sp.top },
      hero: { x: (vw - r.width) / 2, y: vh - peek },
      peek: peek
    };
  }
  function place(p, animate) {
    travel.classList.toggle('moving', !!animate && !reduce);
    travel.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)';
  }
  function layoutTravel() {
    var s = sizes();
    var fit = travel.firstElementChild;
    fit.style.width = s.w + 'px';
    fit.style.height = s.h + 'px';
    fit.style.maxWidth = 'none';
    var d = design(fit.firstElementChild);
    fit.firstElementChild.style.setProperty('--s', Math.min(s.w / d.w, s.h / d.h));
    hero.style.setProperty('--peek', s.peek + 'px');
    document.documentElement.style.setProperty('--peek', s.peek + 'px');
    return s;
  }
  function showStoryPhone() {
    started = true;
    story.classList.add('instant', 'started');
    requestAnimationFrame(function () { requestAnimationFrame(function () { story.classList.remove('instant'); }); });
  }
  function hideStoryPhone() {
    started = false;
    story.classList.add('instant');
    story.classList.remove('started');
  }
  function toStory() {
    var s = layoutTravel();
    clearTimeout(travelTimer);
    travelling = true;
    travel.hidden = false;
    place(s.story, true);
    travelTimer = setTimeout(function () {
      showStoryPhone();
      travel.hidden = true;
      travelling = false;
    }, reduce ? 0 : 860);
  }
  function toHero() {
    if (heroTitle) FX.play(heroTitle);
    var s = layoutTravel();
    clearTimeout(travelTimer);
    travelling = true;
    place(s.story, false);
    travel.hidden = false;
    hideStoryPhone();
    travel.offsetHeight;
    place(s.hero, true);
    travelTimer = setTimeout(function () { travelling = false; }, reduce ? 0 : 860);
  }
  (function initTravel() {
    var s = layoutTravel();
    place(s.hero, false);
    window.addEventListener('resize', function () {
      var n = layoutTravel();
      if (!travel.hidden && !travelling) place(index() === 0 ? n.hero : n.story, false);
    });
  })();

  var lastIndex = 0;

  /* ---------- Hardstops ---------- */
  // Solange eine Station noch animiert, wird Weiterscrollen abgefangen und der Text
  // federt kurz. Ist sie fertig, geht die nächste Bewegung sofort weiter.
  // Zurück geht immer sofort.
  document.documentElement.classList.add('js-steps');
  var sections = Array.prototype.slice.call(document.querySelectorAll('.hero-full, .step, .end'));
  var GESTURE_GAP = 200;   // ms ohne Ereignis = Bewegung beendet
  var TOUCH_MIN = 40;      // Mindeststrecke für einen Wisch
  var inGesture = false, gestureDir = 0, gestureUsed = false, lastWheel = 0;
  var gestureTimer = null, locked = false, unlockTimer = null;

  function index() {
    var y = window.scrollY, best = 0, dist = Infinity;
    sections.forEach(function (el, i) {
      var d = Math.abs(el.offsetTop - y);
      if (d < dist) { dist = d; best = i; }
    });
    return best;
  }
  function textOf(i) {
    var d = sections[i].closest('.duo');
    return d ? d.querySelector('.step-text') : sections[i].querySelector('.step-text, .hero-center, .end-center');
  }
  function nudge(i, dir) {
    var el = textOf(i);
    if (!el || reduce) return;
    el.style.transition = 'transform .16s ease-out';
    el.style.transform = 'translateY(' + (-dir * 14) + 'px)';
    setTimeout(function () {
      el.style.transition = 'transform .4s cubic-bezier(.2,.7,.2,1)';
      el.style.transform = '';
    }, 170);
  }
  function stage(i) {
    var el = sections[i];
    if (!el.classList.contains('step') || +el.dataset.step !== current) return 'done';
    return phase;
  }
  function go(i) {
    i = Math.max(0, Math.min(sections.length - 1, i));
    armedAt = -1;
    var from = index();
    if (from === 0 && i > 0) toStory();
    if (from > 0 && i === 0) toHero();
    lastIndex = i;
    var target = i === sections.length - 1
      ? document.documentElement.scrollHeight - window.innerHeight
      : sections[i].offsetTop;
    locked = true;
    window.scrollTo({ top: target, behavior: reduce ? 'auto' : 'smooth' });
    clearTimeout(unlockTimer);
    unlockTimer = setTimeout(function () { locked = false; }, 800);
    updateEnd(i);
  }
  // Drei Stufen: Überschrift läuft = blockiert. Animation läuft = erster Scroll federt,
  // zweiter geht weiter. Beschreibung steht = sofort weiter. Zurück geht immer.
  var armedAt = -1;
  function gesture(dir) {
    var i = index();
    if ((dir > 0 && i === sections.length - 1) || (dir < 0 && i === 0)) return;
    if (dir > 0) {
      var st = stage(i);
      // Überschrift läuft noch: komplett blockiert, nur kurzes Federn als Rückmeldung
      if (st === 'text') { nudge(i, dir); return; }
      // Animation läuft: erster Scroll federt, zweiter geht weiter
      if (st === 'anim' && armedAt !== i) { armedAt = i; nudge(i, dir); return; }
    }
    go(i + dir);
  }

  window.addEventListener('wheel', function (e) {
    if (e.ctrlKey) return;
    e.preventDefault();
    var now = Date.now();
    var dir = e.deltaY > 0 ? 1 : e.deltaY < 0 ? -1 : 0;
    if (!dir) return;
    var fresh = !inGesture || now - lastWheel > GESTURE_GAP || dir !== gestureDir;
    lastWheel = now;
    clearTimeout(gestureTimer);
    gestureTimer = setTimeout(function () { inGesture = false; }, GESTURE_GAP);
    if (fresh) { inGesture = true; gestureDir = dir; gestureUsed = false; }
    // Schwung nach einem Sprung gehört noch zur alten Bewegung
    if (locked || gestureUsed) return;
    gestureUsed = true;
    gesture(dir);
  }, { passive: false });

  var ty = null;
  window.addEventListener('touchstart', function (e) {
    if (e.touches.length === 1) ty = e.touches[0].clientY;
  }, { passive: true });
  window.addEventListener('touchmove', function (e) {
    if (ty !== null) e.preventDefault();
  }, { passive: false });
  window.addEventListener('touchend', function (e) {
    if (ty === null) return;
    var dy = ty - e.changedTouches[0].clientY;
    ty = null;
    if (locked || Math.abs(dy) < TOUCH_MIN) return;
    gesture(dy > 0 ? 1 : -1);
  });

  window.addEventListener('keydown', function (e) {
    var k = e.key;
    if (['ArrowDown', 'PageDown', ' ', 'ArrowUp', 'PageUp', 'Home', 'End'].indexOf(k) < 0) return;
    e.preventDefault();
    if (locked) return;
    var i = index();
    if (k === 'Home') go(0);
    else if (k === 'End') go(sections.length - 1);
    else gesture(k === 'ArrowUp' || k === 'PageUp' ? -1 : 1);
  });

  // Pfeil bleibt stehen, bis die letzte Station erreicht ist
  function updateEnd(i) {
    if (i === undefined) i = index();
    document.documentElement.classList.toggle('at-end', i === sections.length - 1);
    document.documentElement.classList.toggle('at-hero', i === 0);
  }
  document.querySelectorAll('[data-go]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); if (!locked) go(+a.dataset.go); });
  });
  var hint = document.querySelector('.scroll-hint');
  if (hint) hint.addEventListener('click', function (e) { e.preventDefault(); if (!locked) gesture(1); });
  window.addEventListener('scroll', function () {
    if (locked) return;
    var i = index();
    if (lastIndex === 0 && i > 0 && !started) toStory();
    if (lastIndex > 0 && i === 0) toHero();
    lastIndex = i;
    updateEnd(i);
  }, { passive: true });
  // Einstieg über „Funktionen“ von einer anderen Seite
  if (location.hash === '#funktionen') {
    history.replaceState(null, '', location.pathname);
    travel.hidden = true;
    showStoryPhone();
    window.scrollTo(0, sections[1].offsetTop);
    lastIndex = 1;
  }
  updateEnd();

  window.addEventListener('resize', function () {
    if (!locked) window.scrollTo({ top: sections[index()].offsetTop });
  });
  requestAnimationFrame(function () { requestAnimationFrame(function () { document.documentElement.classList.remove('init'); }); });
})();
