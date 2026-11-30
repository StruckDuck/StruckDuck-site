(function () {
  'use strict';

  // ---- Phone menu ----
  var menu = document.getElementById('menu');
  function closeMenu() {
    if (!menu) return;
    menu.hidden = true;
    document.body.style.overflow = '';
  }
  document.querySelectorAll('[data-menu-open]').forEach(function (b) {
    b.addEventListener('click', function () {
      menu.hidden = false;
      document.body.style.overflow = 'hidden';
    });
  });
  document.querySelectorAll('[data-menu-close]').forEach(function (b) {
    b.addEventListener('click', closeMenu);
  });
  if (menu) {
    menu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', closeMenu);
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeMenu();
  });

  // ---- 3D prints: sort by type ----
  var pcards = [].slice.call(document.querySelectorAll('.card[data-type]'));
  var ppills = [].slice.call(document.querySelectorAll('.pill[data-pfilter]'));
  if (pcards.length && ppills.length) {
    var ptype = '';
    ppills.forEach(function (p) {
      p.addEventListener('click', function () {
        var k = p.getAttribute('data-pfilter');
        ptype = k && ptype === k ? '' : k;
        pcards.forEach(function (c) { c.hidden = !!ptype && c.getAttribute('data-type') !== ptype; });
        ppills.forEach(function (x) {
          var on = x.getAttribute('data-pfilter') === ptype;
          x.classList.toggle('active', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      });
    });
  }

  // ---- App banners ----
  // Mouse: text shows on hover or keyboard focus (pure CSS).
  // Touch: first tap shows the text, second tap opens the page.
  // Phone width: the tapped banner's row dims and the text goes over the larger side.
  var list = document.querySelector('.banners');
  if (list) {
    var all = [].slice.call(list.querySelectorAll('.banner'));
    var panel = list.querySelector('[data-panel]');
    var phone = window.matchMedia('(max-width: 600px)');
    var touch = window.matchMedia('(hover: none)');
    var picked = null;
    var clear = function () {
      if (picked) picked.classList.remove('sel', 'show');
      picked = null;
      all.forEach(function (b) { b.classList.remove('dim'); });
      if (panel) panel.hidden = true;
    };
    var pick = function (b) {
      clear();
      picked = b;
      b.classList.add('sel');
      if (!phone.matches || !panel) { b.classList.add('show'); return; }
      var top = b.offsetTop, h = b.offsetHeight, l = b.offsetLeft, r = l + b.offsetWidth;
      all.forEach(function (x) { if (x !== b && Math.abs(x.offsetTop - top) < 3) x.classList.add('dim'); });
      // Group labels in this row are not covered: the text stops at them.
      var lo = 0, hi = list.clientWidth;
      [].slice.call(list.querySelectorAll('.sub')).forEach(function (sb) {
        if (Math.abs(sb.offsetTop - top) > 3) return;
        if (sb.offsetLeft < l) lo = Math.max(lo, sb.offsetLeft + sb.offsetWidth + 6);
        else hi = Math.min(hi, sb.offsetLeft - 6);
      });
      var leftSide = l - lo >= hi - r;
      panel.style.top = top + 'px';
      panel.style.height = h + 'px';
      panel.style.left = (leftSide ? lo : r) + 'px';
      panel.style.width = (leftSide ? l - lo : hi - r) + 'px';
      panel.querySelector('[data-pt]').textContent = b.getAttribute('data-title');
      panel.querySelector('[data-pd]').textContent = b.getAttribute('data-desc');
      panel.hidden = false;
    };
    list.addEventListener('click', function (e) {
      if (e.target.closest('[data-back]')) { e.preventDefault(); clear(); return; }
      var b = e.target.closest('.banner');
      if (!b || !(phone.matches || touch.matches)) return;
      if (b === picked || e.detail === 0) return; // second tap, or keyboard: open the page
      e.preventDefault();
      pick(b);
    });
    document.addEventListener('click', function (e) { if (picked && !e.target.closest('.banners')) clear(); });
    var lastW = window.innerWidth;
    window.addEventListener('resize', function () {
      if (window.innerWidth !== lastW) { lastW = window.innerWidth; clear(); }
    });
  }

  // ---- Hero photo rotator ----
  var rot = document.querySelector('[data-rotator]');
  if (rot) {
    var slides = [].slice.call(rot.querySelectorAll('.slide'));
    var dots = [].slice.call(rot.querySelectorAll('[data-dot]'));
    var idx = 0, timer = null, held = false;
    var secs = Math.min(60, Math.max(2, Number(rot.getAttribute('data-seconds')) || 5));
    var show = function (n) {
      idx = (n + slides.length) % slides.length;
      slides.forEach(function (sl, i) { sl.classList.toggle('on', i === idx); });
      dots.forEach(function (d, i) { d.classList.toggle('on', i === idx); });
    };
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var stop = function () { if (timer) { clearInterval(timer); timer = null; } };
    var start = function () {
      stop();
      if (slides.length < 2 || reduce || held || document.hidden) return;
      timer = setInterval(function () { show(idx + 1); }, secs * 1000);
    };
    dots.forEach(function (d) {
      d.addEventListener('click', function () { show(Number(d.getAttribute('data-dot'))); start(); });
    });
    rot.addEventListener('mouseenter', function () { held = true; stop(); });
    rot.addEventListener('mouseleave', function () { held = false; start(); });
    rot.addEventListener('focusin', function () { held = true; stop(); });
    rot.addEventListener('focusout', function () { held = false; start(); });
    document.addEventListener('visibilitychange', start);
    var x0 = null;
    rot.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    rot.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 40) { show(idx + (dx < 0 ? 1 : -1)); start(); }
    }, { passive: true });
    start();
  }

  // ---- Gallery (images and YouTube videos) ----
  var YT_ID = /^[\w-]{6,20}$/;
  function playVideo(viewer, id, label) {
    if (!YT_ID.test(id)) return;
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.title = label || 'Video';
    viewer.textContent = '';
    viewer.appendChild(f);
  }
  function facade(viewer, id, label) {
    viewer.textContent = '';
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'yt';
    b.setAttribute('aria-label', 'Play video: ' + label);
    var img = document.createElement('img');
    img.alt = '';
    img.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
    var p = document.createElement('span');
    p.className = 'play-big';
    p.setAttribute('aria-hidden', 'true');
    b.appendChild(img);
    b.appendChild(p);
    b.addEventListener('click', function () { playVideo(viewer, id, label); });
    viewer.appendChild(b);
  }
  document.querySelectorAll('[data-gallery]').forEach(function (g) {
    var viewer = g.querySelector('[data-viewer]');
    var thumbs = Array.prototype.slice.call(g.querySelectorAll('[data-thumb]'));
    var firstYt = viewer.querySelector('[data-yt]');
    if (firstYt) {
      var fid = firstYt.getAttribute('data-yt');
      firstYt.addEventListener('click', function () { playVideo(viewer, fid, 'Video'); });
    }
    function show(i) {
      var t = thumbs[i];
      if (!t) return;
      thumbs.forEach(function (x, n) {
        x.classList.toggle('current', n === i);
        x.setAttribute('aria-current', n === i ? 'true' : 'false');
      });
      var label = t.getAttribute('data-alt') || '';
      if (t.getAttribute('data-kind') === 'youtube') {
        facade(viewer, t.getAttribute('data-id'), label);
      } else {
        viewer.textContent = '';
        var img = document.createElement('img');
        img.src = t.getAttribute('data-src');
        img.alt = label;
        viewer.appendChild(img);
      }
    }
    thumbs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(i); });
    });
    g.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var cur = thumbs.findIndex(function (x) { return x.classList.contains('current'); });
      var next = e.key === 'ArrowRight' ? Math.min(cur + 1, thumbs.length - 1) : Math.max(cur - 1, 0);
      if (next !== cur) {
        show(next);
        thumbs[next].focus();
      }
    });
  });

  // ---- Email signup ----
  document.querySelectorAll('form[data-signup]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = form.querySelector('[data-msg]');
      var email = (form.elements.email.value || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        msg.textContent = 'Enter a valid email address.';
        return;
      }
      msg.textContent = 'Sending...';
      fetch('/api/subscribe', { method: 'POST', body: new FormData(form) })
        .then(function (r) {
          if (!r.ok) throw new Error('not ok');
          form.textContent = '';
          var done = document.createElement('p');
          done.className = 'serif';
          done.style.fontSize = '24px';
          done.textContent = 'Check your email to confirm.';
          form.appendChild(done);
        })
        .catch(function () {
          msg.textContent = "Signup isn't connected yet.";
        });
    });
  });
})();
