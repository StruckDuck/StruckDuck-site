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

  // ---- 3D print files: one filter at a time (a type, or Free, or Paid) ----
  var pcards = [].slice.call(document.querySelectorAll('.card[data-type]'));
  var ppills = [].slice.call(document.querySelectorAll('.filters .pill'));
  if (pcards.length && ppills.length) {
    var sel = null; // { by: 'type' | 'price', v: value }
    var apply = function () {
      pcards.forEach(function (c) {
        c.hidden = !!sel && c.getAttribute(sel.by === 'type' ? 'data-type' : 'data-price') !== sel.v;
      });
      ppills.forEach(function (x) {
        var on = x.hasAttribute('data-pall') ? !sel
          : x.hasAttribute('data-pfilter') ? !!sel && sel.by === 'type' && sel.v === x.getAttribute('data-pfilter')
          : !!sel && sel.by === 'price' && sel.v === x.getAttribute('data-pprice');
        x.classList.toggle('active', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    ppills.forEach(function (p) {
      p.addEventListener('click', function () {
        var next = null;
        if (p.hasAttribute('data-pfilter')) next = { by: 'type', v: p.getAttribute('data-pfilter') };
        else if (p.hasAttribute('data-pprice')) next = { by: 'price', v: p.getAttribute('data-pprice') };
        sel = next && sel && sel.by === next.by && sel.v === next.v ? null : next;
        apply();
      });
    });
  }

  // ---- App banners ----
  // Mouse: text shows on hover or keyboard focus (pure CSS).
  // Touch: first tap shows the text, second tap opens the page.
  // Phone width: the other banners dim and the text goes over the dimmed side with more room.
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
      list.querySelectorAll('.dim').forEach(function (x) { x.classList.remove('dim'); });
      if (panel) panel.hidden = true;
    };
    var pick = function (b) {
      clear();
      picked = b;
      b.classList.add('sel');
      if (!phone.matches || !panel) { b.classList.add('show'); return; }
      all.forEach(function (x) { if (x !== b) x.classList.add('dim'); });
      [].slice.call(list.querySelectorAll('.sub')).forEach(function (sb) { sb.classList.add('dim'); });
      panel.hidden = false;
      panel.style.top = 'auto'; panel.style.bottom = 'auto';
      var above = b.offsetTop, below = list.offsetHeight - (b.offsetTop + b.offsetHeight);
      if (below >= above) panel.style.top = (b.offsetTop + b.offsetHeight + 8) + 'px';
      else panel.style.bottom = (list.offsetHeight - b.offsetTop + 8) + 'px';
      panel.querySelector('[data-pt]').textContent = b.getAttribute('data-title');
      panel.querySelector('[data-pd]').textContent = b.getAttribute('data-desc');
    };
    list.addEventListener('click', function (e) {
      if (e.target.closest('[data-px]')) { clear(); return; }
      var b = e.target.closest('.banner');
      if (picked && !b && !e.target.closest('[data-panel]')) { clear(); return; }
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

  // ---- Current app version (read from the app's own version file) ----
  var verEl = document.querySelector('[data-version-url]');
  if (verEl && window.fetch) {
    fetch(verEl.getAttribute('data-version-url'), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var v = j && j.version != null ? String(j.version).trim() : '';
      if (!/^[A-Za-z0-9][A-Za-z0-9 .+_-]{0,19}$/.test(v)) return;
      verEl.querySelector('[data-ver]').textContent = v;
      verEl.hidden = false;
    }).catch(function () {});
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

  // ---- Beta signup (app pages) ----
  document.querySelectorAll('form[data-beta]').forEach(function (form) {
    var box = form.closest('[data-beta-box]');
    var msg = form.querySelector('[data-msg]');
    var btn = form.querySelector('button[type=submit]');
    var opened = Date.now();
    var KEY = 'sd-beta-' + form.dataset.slug;
    var done = box.querySelector('[data-done]');
    var link = done.querySelector('[data-link]');
    var top = document.querySelector('[data-beta-top]');
    // Once someone has joined, this page shows the app link instead of the signup.
    var showJoined = function (url, label) {
      var ok = url && /^https?:\/\//i.test(url);
      if (ok) { link.href = url; link.textContent = label || 'Open the app'; } else { link.hidden = true; }
      form.hidden = true;
      done.hidden = false;
      if (top && ok) { top.href = url; top.textContent = label || 'Open the app'; top.target = '_blank'; top.rel = 'noopener'; }
    };
    // Only the email is remembered. The link is looked up again each visit, so it is always the current one.
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (saved && saved.email) {
        fetch('/api/beta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug: form.dataset.slug, email: saved.email, check: true }) })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (j) { if (j && j.ok) showJoined(j.url, j.label); })
          .catch(function () {});
      } else if (saved) { localStorage.removeItem(KEY); }
    } catch (e1) {}
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = function (n) { return (form.elements[n].value || '').trim(); };
      if (!v('model') || !v('ios') || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))) {
        msg.textContent = 'Fill in all three boxes with a valid email.';
        return;
      }
      msg.textContent = 'Sending...';
      btn.disabled = true;
      fetch('/api/beta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: form.dataset.slug, model: v('model'), ios: v('ios'), email: v('email'), waited: Date.now() - opened })
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || !j.ok) throw new Error(j.error || 'Something went wrong. Try again.');
          showJoined(j.url, j.label);
          try { localStorage.setItem(KEY, JSON.stringify({ email: v('email').toLowerCase() })); } catch (e2) {}
        });
      }).catch(function (err) {
        btn.disabled = false;
        msg.textContent = err.message || 'Something went wrong. Try again.';
      });
    });
  });

  // ---- Beta feedback (screenshots are shrunk here before sending) ----
  var shrink = function (file) {
    return new Promise(function (resolve) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return resolve(file);
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var scale = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
        if (scale === 1 && file.size < 1.5 * 1024 * 1024) return resolve(file);
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (blob) { resolve(!blob || blob.size >= file.size ? file : new File([blob], 'screenshot.webp', { type: blob.type })); }, 'image/webp', 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  };
  document.querySelectorAll('form[data-feedback]').forEach(function (form) {
    var opened = Date.now();
    var msg = form.querySelector('[data-msg]');
    var btn = form.querySelector('button[type=submit]');
    var pick = form.querySelector('[data-shots]');
    var prev = form.querySelector('[data-prev]');
    var done = document.querySelector('[data-fb-done]');
    var files = [];
    // Clone log page: a Paste button reads the clipboard into a locked box
    var resetLog = null;
    var logArea = form.querySelector('[data-paste-area]');
    if (logArea) {
      var logField = form.querySelector('[data-logfield]');
      var logCount = form.querySelector('[data-logcount]');
      var logAgain = form.querySelector('[data-repaste]');
      var logManual = form.querySelector('[data-manual]');
      var logBox = form.elements.message;
      var LOG_MAX = 200000;
      var countLog = function () { logCount.textContent = Array.from(logBox.value).length.toLocaleString('en-US') + ' characters'; };
      var showLog = function (text, editable) {
        logBox.readOnly = !editable;
        logBox.value = text;
        logArea.hidden = true; logField.hidden = false; btn.hidden = false; logAgain.hidden = !!editable;
        countLog();
      };
      resetLog = function () {
        logArea.hidden = false; logField.hidden = true; btn.hidden = true; logAgain.hidden = true; logManual.hidden = true;
        logBox.readOnly = true; logBox.value = '';
      };
      var pasteLog = function () {
        msg.textContent = '';
        if (!navigator.clipboard || !navigator.clipboard.readText) {
          msg.textContent = 'This browser will not let the page read your clipboard.';
          logManual.hidden = false; return;
        }
        navigator.clipboard.readText().then(function (t) {
          t = (t || '').replace(/\r/g, '');
          if (!t.trim()) { msg.textContent = 'Your clipboard is empty. Copy the clone log in the app first.'; return; }
          var cut = t.length > LOG_MAX;
          showLog(cut ? t.slice(0, LOG_MAX) : t, false);
          if (cut) msg.textContent = 'That log is longer than 200,000 characters, so the end was cut off.';
        }).catch(function () {
          msg.textContent = 'Could not read your clipboard. Tap the button again and allow paste.';
          logManual.hidden = false;
        });
      };
      form.querySelector('[data-paste]').addEventListener('click', pasteLog);
      logAgain.addEventListener('click', pasteLog);
      logManual.addEventListener('click', function () { msg.textContent = ''; showLog('', true); logBox.focus(); });
      logBox.addEventListener('input', countLog);
    }
    var showPrev = function () {
      if (!prev) return;
      prev.textContent = '';
      files.forEach(function (f, i) {
        var box = document.createElement('div'); box.className = 'fb-thumb';
        var im = document.createElement('img'); im.alt = ''; im.src = URL.createObjectURL(f);
        var x = document.createElement('button'); x.type = 'button'; x.textContent = 'Remove';
        x.addEventListener('click', function () { files.splice(i, 1); showPrev(); });
        box.appendChild(im); box.appendChild(x); prev.appendChild(box);
      });
    };
    if (pick) pick.addEventListener('change', function () {
      files = files.concat([].slice.call(pick.files)).slice(0, 3);
      pick.value = '';
      showPrev();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = (form.elements.message.value || '').trim();
      if (!text) { msg.textContent = 'Write your feedback first.'; return; }
      msg.textContent = 'Sending...';
      btn.disabled = true;
      Promise.all(files.map(shrink)).then(function (small) {
        var fd = new FormData();
        fd.append('slug', form.dataset.slug);
        fd.append('t', form.dataset.tag);
        fd.append('v', form.dataset.v || '');
        fd.append('kind', form.elements.kind.value);
        fd.append('message', text);
        if (form.elements.email) fd.append('email', (form.elements.email.value || '').trim());
        fd.append('waited', String(Date.now() - opened));
        small.forEach(function (f) { fd.append('shot', f, f.name || 'screenshot'); });
        return fetch('/api/feedback', { method: 'POST', body: fd });
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || !j.ok) throw new Error(j.error || 'Something went wrong. Try again.');
          form.hidden = true; done.hidden = false;
          form.reset(); files = []; showPrev(); msg.textContent = ''; btn.disabled = false;
          if (resetLog) resetLog();
        });
      }).catch(function (err) {
        btn.disabled = false;
        msg.textContent = err.message || 'Something went wrong. Try again.';
      });
    });
    var again = document.querySelector('[data-fb-again]');
    if (again) again.addEventListener('click', function () { done.hidden = true; form.hidden = false; opened = Date.now() - 2000; });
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
