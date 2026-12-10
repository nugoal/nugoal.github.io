  (function () {
    var els = document.querySelectorAll('.fade');
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.forEach(function (e) { e.classList.add('in'); }); return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -12% 0px' });
    els.forEach(function (e) { io.observe(e); });
  
    // Pfeil unten: springt zum nächsten Abschnitt, verschwindet am Seitenende
    var blocks = Array.prototype.slice.call(document.querySelectorAll('.about .block'));
    var hint = document.querySelector('.scroll-hint');
    function atBottom() {
      var end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      document.documentElement.classList.toggle('at-bottom', end);
    }
    window.addEventListener('scroll', atBottom, { passive: true });
    window.addEventListener('resize', atBottom);
    atBottom();
    if (hint) hint.addEventListener('click', function (e) {
      e.preventDefault();
      var top = 96;
      var next = blocks.filter(function (b) { return b.getBoundingClientRect().top > top + 8; })[0];
      if (next) next.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
    });
  })();
