// Page block editor for app and site listings. The blocks live in a hidden field as JSON.
(function () {
  var sec = document.querySelector('[data-blocks-sec]');
  if (!sec) return;
  var form = sec.closest('form');
  var val = sec.querySelector('[data-blocks-val]');
  var list = sec.querySelector('[data-blocks-list]');
  var picker = sec.querySelector('[data-blocks-type]');
  var addBtn = sec.querySelector('[data-blocks-add]');
  var status = sec.querySelector('[data-blocks-status]');
  var state = [];
  try { state = JSON.parse(val.value || '[]'); } catch (e) { state = []; }
  if (!Array.isArray(state)) state = [];

  var NAMES = { text: 'Text', image: 'Images', features: 'Features', steps: 'Steps', video: 'Video', beta: 'Beta signup', button: 'Button' };
  var busy = 0;
  var setBusy = function (n) {
    busy += n;
    [].slice.call(form.querySelectorAll('button[type=submit]')).forEach(function (b) { b.disabled = busy > 0; });
  };
  var save = function () { val.value = JSON.stringify(state); };

  var el = function (tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k]; else if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  };
  var field = function (label, input) { return el('div', { class: 'f' }, [el('label', { text: label }), input]); };
  var bind = function (obj, key, tag, attrs) {
    var i = el(tag, attrs || {});
    i.value = obj[key] || '';
    i.addEventListener('input', function () { obj[key] = i.value; save(); });
    return i;
  };
  var btn = function (text, cls, fn) {
    var b = el('button', { type: 'button', class: cls, text: text });
    b.addEventListener('click', fn);
    return b;
  };
  var move = function (arr, i, d) {
    var j = i + d;
    if (j < 0 || j >= arr.length) return;
    var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    render();
  };
  var rowTools = function (arr, i) {
    return el('span', { class: 'bk-tools' }, [
      btn('↑', 'btn-quiet', function () { move(arr, i, -1); }),
      btn('↓', 'btn-quiet', function () { move(arr, i, 1); }),
      btn('Remove', 'btn-quiet', function () { arr.splice(i, 1); render(); })
    ]);
  };

  // Shrink big photos before upload, like the gallery does.
  var prepare = function (file) {
    return new Promise(function (resolve) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return resolve(file);
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var scale = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
        if (scale === 1 && file.size < 1.5 * 1024 * 1024) return resolve(file);
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (blob) { resolve(!blob || blob.size >= file.size ? file : new File([blob], 'image', { type: blob.type })); }, 'image/webp', 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  };
  var postFile = function (f) {
    var fd = new FormData();
    fd.append('file', f, f.name || 'image');
    return fetch('/admin/upload', { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || !j.src) throw new Error(j.error || (r.status === 302 || r.redirected ? 'You were signed out. Sign in again.' : 'Upload failed.'));
        return j.src;
      });
    });
  };

  var editors = {
    text: function (b) {
      return [field('Heading (optional)', bind(b, 'heading', 'input', { type: 'text', maxlength: 120 })),
        field('Text (blank line or new line starts a paragraph)', bind(b, 'body', 'textarea', { rows: 6 }))];
    },
    image: function (b) {
      b.images = b.images || [];
      var row = el('div', { class: 'bk-imgs' });
      b.images.forEach(function (im, i) {
        var pic = el('img', { src: im.src, alt: '' });
        row.appendChild(el('div', { class: 'bk-img' }, [pic, el('span', { class: 'bk-tools' }, [
          btn('←', 'btn-quiet', function () { move(b.images, i, -1); }),
          btn('→', 'btn-quiet', function () { move(b.images, i, 1); }),
          btn('Remove', 'btn-quiet', function () { b.images.splice(i, 1); render(); })
        ])]));
      });
      var file = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', hidden: '' });
      var add = btn('+ Add image', 'btn-line', function () { file.click(); });
      if (b.images.length >= 3) add.hidden = true;
      file.addEventListener('change', function () {
        var f = file.files[0]; file.value = '';
        if (!f) return;
        status.textContent = 'Uploading...'; setBusy(1);
        prepare(f).then(postFile).then(function (src) { b.images.push({ src: src, alt: '' }); status.textContent = ''; render(); })
          .catch(function (e) { status.textContent = e.message; })
          .then(function () { setBusy(-1); });
      });
      var sz = el('select', { class: 'bk-size' }, [['small', 'Small (about 260 px wide)'], ['medium', 'Medium (about 420 px wide)'], ['large', 'Large (full width)']].map(function (o) { return el('option', { value: o[0], text: o[1] }); }));
      sz.value = b.size || 'large';
      sz.addEventListener('change', function () { b.size = sz.value; save(); });
      return [el('p', { class: 'hint', text: 'Up to 3 images side by side. Two images make a comparison.' }), row, el('div', {}, [add, file]),
        field('Size of each image', sz),
        field('Caption (optional)', bind(b, 'caption', 'input', { type: 'text', maxlength: 400 }))];
    },
    features: function (b) {
      b.items = b.items || [];
      var box = el('div', { class: 'bk-items' });
      b.items.forEach(function (it, i) {
        box.appendChild(el('div', { class: 'bk-item' }, [
          field('Title', bind(it, 'title', 'input', { type: 'text', maxlength: 120 })),
          field('Text', bind(it, 'text', 'textarea', { rows: 3 })),
          rowTools(b.items, i)
        ]));
      });
      return [field('Heading (optional)', bind(b, 'heading', 'input', { type: 'text', maxlength: 120 })), box,
        btn('+ Add feature', 'btn-line', function () { b.items.push({ title: '', text: '' }); render(); })];
    },
    steps: function (b) {
      b.items = b.items || [];
      var box = el('div', { class: 'bk-items' });
      b.items.forEach(function (it, i) {
        var inp = el('input', { type: 'text', maxlength: 300 });
        inp.value = it;
        inp.addEventListener('input', function () { b.items[i] = inp.value; save(); });
        box.appendChild(el('div', { class: 'bk-item' }, [field('Step ' + (i + 1), inp), rowTools(b.items, i)]));
      });
      return [field('Heading (optional)', bind(b, 'heading', 'input', { type: 'text', maxlength: 120 })), box,
        btn('+ Add step', 'btn-line', function () { b.items.push(''); render(); })];
    },
    video: function (b) {
      return [field('Heading (optional)', bind(b, 'heading', 'input', { type: 'text', maxlength: 120 })),
        field('YouTube link', bind(b, 'url', 'input', { type: 'text', placeholder: 'https://youtu.be/...' })),
        field('Caption (optional)', bind(b, 'caption', 'input', { type: 'text', maxlength: 400 }))];
    },
    beta: function (b) {
      return [el('p', { class: 'hint', text: 'Shows the signup form (iPhone model, iOS version, email). After signing up, people see this listing\'s main button link. The page\'s top button jumps here.' }),
        field('Heading', bind(b, 'heading', 'input', { type: 'text', maxlength: 120 })),
        field('Text above the form', bind(b, 'text', 'textarea', { rows: 3 })),
        field('Top button label', bind(b, 'topLabel', 'input', { type: 'text', maxlength: 60 })),
        field('Submit button label', bind(b, 'submitLabel', 'input', { type: 'text', maxlength: 60 })),
        field('Text after signing up', bind(b, 'doneText', 'input', { type: 'text', maxlength: 300 })),
        field('Note under the link (optional)', bind(b, 'doneNote', 'textarea', { rows: 3, maxlength: 400 }))];
    },
    button: function (b) {
      return [field('Label', bind(b, 'label', 'input', { type: 'text', maxlength: 80 })),
        field('Link (https://)', bind(b, 'url', 'input', { type: 'url', maxlength: 500 }))];
    }
  };

  var render = function () {
    list.textContent = '';
    state.forEach(function (b, i) {
      var head = el('div', { class: 'bk-head' }, [el('b', { text: NAMES[b.type] || b.type }), rowTools(state, i)]);
      var kids = (editors[b.type] ? editors[b.type](b) : []);
      list.appendChild(el('div', { class: 'bk' }, [head].concat(kids)));
    });
    if (!state.length) list.appendChild(el('p', { class: 'hint', text: 'No blocks yet. Add one below.' }));
    [].slice.call(picker.options).forEach(function (o) { if (o.value === 'beta') o.disabled = state.some(function (b) { return b.type === 'beta'; }); });
    if (picker.selectedOptions[0] && picker.selectedOptions[0].disabled) picker.value = 'text';
    save();
  };

  addBtn.addEventListener('click', function () {
    var t = picker.value;
    var b = { type: t };
    if (t === 'beta') { b.heading = 'Join the free beta'; b.topLabel = 'Join the free beta'; b.submitLabel = 'Join the free beta'; b.doneText = "You're in. Here is the link:"; b.doneNote = 'Open the link in Safari, tap Share, then Add to Home Screen. Use that icon to open the app so your feedback comes with your phone details.'; }
    if (t === 'features' || t === 'steps') b.items = [];
    if (t === 'image') { b.images = []; b.size = 'medium'; }
    state.push(b);
    render();
    var last = list.lastElementChild;
    if (last && last.scrollIntoView) last.scrollIntoView({ block: 'nearest' });
  });

  form.addEventListener('submit', function () {
    // Prints have no blocks: leave them out of the save so nothing is overwritten.
    val.disabled = sec.hidden;
    save();
  });
  render();
})();
