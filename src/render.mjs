// Pure page renderers. They take plain data and return HTML strings, so the same
// code can run at build time now and inside Cloudflare Pages Functions later.

// Bump this whenever style.css or app.js changes, so browsers and Cloudflare fetch the new files.
const ASSET_V = '20261207c';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const YT_ID = /^[\w-]{6,20}$/;
const isYoutube = (m) => m && m.kind === 'youtube' && YT_ID.test(m.id || '');
const ytThumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
const thumbSrc = (m) => (isYoutube(m) ? ytThumb(m.id) : m.src);
const validMedia = (l) => (l.media || []).filter((m) => (m.kind === 'image' && /^(\/|https:\/\/)/.test(m.src || '')) || isYoutube(m));
// Links only go to http(s), same-site paths, or in-page anchors.
const safeUrl = (u) => (/^(https?:\/\/|\/|#)/i.test(String(u || '')) ? String(u) : '#');

export const isPrint = (l) => /print/i.test(l.format || '');
const isFree = (l) => /^\s*free/i.test(l.price || '');
export const tagText = (l) => `${l.type} · ${l.format}`.toUpperCase();
const filterKey = (l) => String(l.type || '').toLowerCase();
const bannerOf = (l) => (l.banner && /^(\/|https:\/\/)/.test(l.banner) ? l.banner : '');

const chevron =
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F28A30" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"></path></svg>';

// Home page sections, used by the header and menu links.
const SECTIONS = [
  { hash: 'apps', label: 'Apps and Sites' },
  { hash: 'prints', label: '3D Print Files' },
];
// Apps and sites are grouped by type, in this order.
const GROUPS = [['Tool', 'Tools'], ['Trick', 'Tricks'], ['Amusement', 'Amusements']];
// Apps that publish a small version file next to the app, so their page can show the current version.
const VERSIONED = ['doppulator'];
function versionUrl(l) {
  if (!VERSIONED.includes(l.slug) || !/^https:\/\//.test(l.buttonUrl || '')) return '';
  try {
    const u = new URL(l.buttonUrl);
    u.search = ''; u.hash = '';
    u.pathname = u.pathname.replace(/[^/]*\.[^/]*$/, '');
    if (!u.pathname.endsWith('/')) u.pathname += '/';
    return u.origin + u.pathname + 'version.json';
  } catch { return ''; }
}

const APP_GROUPS = [['Trick', 'Tricks'], ['Tool', 'Tools'], ['Amusement', 'Amusements']];

export function layout({ title, description, body, noindex = false }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">${noindex ? '\n<meta name="robots" content="noindex">' : ''}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta name="theme-color" content="#00272E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bree+Serif&family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css?v=${ASSET_V}">
</head>
<body>
${body}
<script src="/app.js?v=${ASSET_V}" defer></script>
</body>
</html>
`;
}

function header() {
  return `<header class="site-header">
  <a href="/" class="brand" aria-label="StruckDuck home"><img class="brand-logo" src="/img/logo.png" alt="StruckDuck" width="1400" height="402"></a>
  <nav class="site-nav" aria-label="Main">
    ${SECTIONS.map((f) => `<a href="/#${f.hash}">${f.label}</a>`).join('\n    ')}
    <a href="#signup" class="btn btn-primary btn-small">Get new tools</a>
  </nav>
  <button class="menu-open" type="button" aria-label="Open menu" data-menu-open>
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"></path></svg>
  </button>
</header>`;
}

function menu() {
  return `<div class="menu" id="menu" hidden>
  <div class="menu-top">
    <a href="/" class="brand" aria-label="StruckDuck home"><img class="brand-logo" src="/img/logo.png" alt="StruckDuck" width="1400" height="402"></a>
    <button class="menu-close" type="button" aria-label="Close menu" data-menu-close>
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"></path></svg>
    </button>
  </div>
  <nav class="menu-links" aria-label="Menu">
    ${SECTIONS.map((f) => `<a href="/#${f.hash}"><span>${f.label}</span>${chevron}</a>`).join('\n    ')}
  </nav>
  <div class="menu-bottom">
    <p>Get a note when something new is released.</p>
    <a href="#signup" class="btn btn-primary">Get new tools</a>
  </div>
</div>`;
}

function signupForm() {
  return `<form class="signup-form" data-signup novalidate>
        <div class="signup-row">
          <input type="email" name="email" placeholder="Your email address" autocomplete="email" aria-label="Your email address" required>
          <button type="submit" class="btn btn-primary">Sign up</button>
        </div>
        <p class="signup-note" data-msg>We'll email you to confirm. Unsubscribe anytime.</p>
      </form>`;
}

function signup(variant) {
  if (variant === 'compact') {
    return `<footer class="signup signup-compact" id="signup">
  <div class="wrap signup-inner">
    <p class="serif">Get a note when something new is released.</p>
    ${signupForm()}
  </div>
</footer>`;
  }
  return `<footer class="signup signup-big" id="signup">
  <div class="wrap signup-inner">
    <img src="/img/foot.png" alt="" class="signup-foot" width="97" height="150">
    <div class="signup-copy">
      <h2 class="serif">Get a note when something new is released.</h2>
      <p>New tools, tricks, and amusements for magicians.</p>
    </div>
    ${signupForm()}
  </div>
</footer>`;
}

function cardCover(l) {
  const first = validMedia(l)[0];
  const img = first ? `<img src="${esc(thumbSrc(first))}" alt="" loading="lazy">` : '';
  return `<div class="card-img">${img}<span class="chip">${esc(tagText(l))}</span></div>`;
}

function card(l) {
  return `<a class="card" href="/${esc(l.slug)}" data-type="${esc(filterKey(l))}" data-price="${isFree(l) ? 'free' : 'paid'}">
      ${cardCover(l)}
      <h2>${esc(l.title)}</h2>
      <p>${esc(l.descriptor)}</p>
      ${l.price ? `<div class="price">${esc(l.price)}</div>` : ''}
      <span class="card-tag" aria-hidden="true">${esc(tagText(l))}</span>
    </a>`;
}

function banner(l) {
  const src = bannerOf(l);
  const art = src
    ? `<span class="art"><img src="${esc(src)}" alt="" width="1340" height="300" loading="lazy" decoding="async"></span>`
    : `<span class="ph"><b aria-hidden="true">${esc(l.title)}</b></span>`;
  return `<a class="banner${src ? '' : ' nobanner'}" href="/${esc(l.slug)}" data-title="${esc(l.title)}" data-desc="${esc(l.descriptor)}">
      ${art}
      <span class="txt"><strong>${esc(l.title)}</strong><span class="one">${esc(l.descriptor)}</span><em aria-hidden="true">OPEN →</em></span>
    </a>`;
}

// Banners in one continuous list. Each group starts with a small header that sits
// above the banners on wide screens and beside them on phones.
function appsSection(apps) {
  if (!apps.length) return '';
  const blocks = APP_GROUPS.map(([type, label]) => {
    const items = apps.filter((l) => l.type === type);
    if (!items.length) return '';
    return `<div class="lead"><div class="sub"><h3>${label}</h3></div>${banner(items[0])}</div>
    ${items.slice(1).map(banner).join('\n    ')}`;
  }).filter(Boolean).join('\n    ');
  return `<section class="wrap apps" id="apps" aria-labelledby="apps-h">
  <h2 class="sec-h" id="apps-h">Apps and Sites</h2>
  <div class="banners">
    ${blocks}
    <div class="panel" data-panel hidden>
      <button class="panel-x" type="button" data-px aria-label="Close description">×</button>
      <b data-pt></b><span data-pd></span><em>TAP AGAIN TO OPEN →</em>
    </div>
  </div>
</section>`;
}

function printsSection(prints, cults) {
  if (!prints.length) return '';
  const types = GROUPS.filter(([t]) => prints.some((l) => l.type === t));
  const hasFree = prints.some(isFree), hasPaid = prints.some((l) => !isFree(l));
  const showTypes = types.length > 1, showPrice = hasFree && hasPaid;
  const pills = showTypes || showPrice
    ? `<div class="filters scroll-x" role="group" aria-label="Sort 3D print files">
    <button type="button" class="pill active" data-pall aria-pressed="true">All</button>
    ${showTypes ? types.map(([t, label]) => `<button type="button" class="pill" data-pfilter="${esc(t.toLowerCase())}" aria-pressed="false">${label}</button>`).join('\n    ') : ''}
    ${showTypes && showPrice ? '<span class="pill-sep" aria-hidden="true"></span>' : ''}
    ${showPrice ? '<button type="button" class="pill" data-pprice="free" aria-pressed="false">Free</button>\n    <button type="button" class="pill" data-pprice="paid" aria-pressed="false">Paid</button>' : ''}
  </div>`
    : '';
  return `<section class="wrap shelf" id="prints" aria-labelledby="prints-h">
  <h2 class="sec-h" id="prints-h">3D Print Files</h2>
  ${pills}
  <div class="grid">
    ${prints.map(card).join('\n    ')}
  </div>
  <p class="cults-link"><a href="${esc(cults)}" rel="noopener">See everything on Cults3D</a></p>
</section>`;
}

function introHtml(text) {
  const paras = String(text || '').split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
  if (!paras.length) return '';
  return `<section class="wrap intro" aria-label="About StruckDuck">
  ${paras.map((t) => `<p>${esc(t).replace(/\n/g, '<br>')}</p>`).join('\n  ')}
</section>`;
}

function heroPhotosHtml(photos, seconds, listings) {
  const byslug = new Map(listings.map((l) => [l.slug, l]));
  const slides = photos.map((p, i) => {
    const img = `<img src="${esc(p.src)}" alt="" width="1600" height="900"${i === 0 ? ' fetchpriority="high"' : ' loading="lazy"'}>`;
    const l = byslug.get(p.link);
    const cls = `slide${i === 0 ? ' on' : ''}`;
    return l
      ? `<a class="${cls}" href="/${esc(l.slug)}" aria-label="${esc(l.title)}">${img}</a>`
      : `<div class="${cls}">${img}</div>`;
  }).join('\n      ');
  const dots = photos.length > 1
    ? `<div class="dots">${photos.map((_, i) => `<button type="button" data-dot="${i}" class="${i === 0 ? 'on' : ''}" aria-label="Show photo ${i + 1}"></button>`).join('')}</div>`
    : '';
  return `<section class="hero hero-photos" id="top">
  ${header()}
  <h1 class="sr-only">Tools, tricks, and amusements for magicians.</h1>
  <div class="stage-wrap">
    <div class="stage" data-rotator data-seconds="${Number(seconds) || 5}">
      ${slides}
      ${dots}
    </div>
  </div>
</section>`;
}

export function renderHome(listings, site, intro = '', heroPhotos = [], heroSeconds = 5) {
  const cults = safeUrl(site.cultsUrl);
  const apps = listings.filter((l) => !isPrint(l));
  const prints = listings.filter(isPrint);
  const body = `${menu()}
${heroPhotos.length ? heroPhotosHtml(heroPhotos, heroSeconds, listings) : `<section class="hero" id="top">
  ${header()}
  <div class="hero-inner">
    <div class="hero-text">
      <h1 class="serif">Tools, tricks,<br>and amusements<br>for magicians.</h1>
    </div>
    <img class="hero-art" src="/img/hero.webp" alt="A hand holding a wooden impossible triangle" width="317" height="475">
  </div>
  <a class="scroll-cue" href="#shelf">Scroll<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg></a>
</section>`}
${introHtml(intro)}
<main id="shelf">
${appsSection(apps)}
${printsSection(prints, cults)}
${apps.length || prints.length ? '' : '<p class="wrap empty">Nothing here yet.</p>'}
</main>
${signup('big')}`;
  return layout({
    title: 'StruckDuck: tools, tricks, and amusements for magicians',
    description: "Personal projects I'm sharing at little to no cost.",
    body,
  });
}

function galleryHtml(l) {
  const media = validMedia(l);
  if (!media.length) return `<section class="gallery"><div class="viewer viewer-empty"></div></section>`;
  const first = media[0];
  const viewerInner = isYoutube(first)
    ? ytFacade(first.id, first.alt || l.title)
    : `<img src="${esc(first.src)}" alt="${esc(first.alt || l.title)}">`;
  const thumbs =
    media.length > 1
      ? `<div class="thumbs scroll-x">
      ${media
        .map((m, i) => {
          const label = m.alt || (isYoutube(m) ? 'Video' : `Image ${i + 1}`);
          return `<button type="button" class="thumb${i === 0 ? ' current' : ''}" data-thumb data-kind="${esc(m.kind)}" ${
            isYoutube(m) ? `data-id="${esc(m.id)}"` : `data-src="${esc(m.src)}"`
          } data-alt="${esc(label)}" aria-label="${esc(label)}" aria-current="${i === 0}"><img src="${esc(thumbSrc(m))}" alt="" loading="lazy">${
            isYoutube(m) ? '<span class="play-badge" aria-hidden="true"></span>' : ''
          }</button>`;
        })
        .join('\n      ')}
    </div>`
      : '';
  return `<section class="gallery" data-gallery>
    <div class="viewer" data-viewer>${viewerInner}</div>
    ${thumbs}
  </section>`;
}

function ytFacade(id, label) {
  return `<button type="button" class="yt" data-yt="${esc(id)}" aria-label="Play video: ${esc(label)}"><img src="${ytThumb(id)}" alt=""><span class="play-big" aria-hidden="true"></span></button>`;
}

// ---- Page blocks (app and site listings) ----
// Starter page for Doppulator, shown until a page has been saved in the admin.
const DEFAULT_PAGES = {
  doppulator: [
    { type: 'text', heading: 'A calculator that is not the calculator', body: 'Doppulator builds a clone of your iPhone calculator. It looks and works like the real one, and it lets you force as many preset totals as you like on a spectator.\nThe math can be checked afterwards, so it holds up when they go back over the numbers.' },
    { type: 'features', heading: 'What it does', items: [
      { title: 'A clone of the real calculator', text: 'It is built to match your iPhone calculator, so nothing looks off when you hand over the phone.' },
      { title: 'Preset force totals', text: 'Make a list of the totals you want to force and use as many as you like.' },
      { title: 'Math that checks out', text: 'Let them check it afterwards. The numbers add up.' },
      { title: 'Date and time', text: 'Force the date and time too.' },
      { title: 'Decoy icons for your home screen', text: 'Pick a decoy icon so the app does not look like a magic app on your home screen.' },
    ].map(({ title, text }) => ({ title, text })) },
    { type: 'beta', heading: 'Join the free beta', text: 'Tell me which iPhone you use and I will send you the link.', topLabel: 'Join the free beta', submitLabel: 'Join the free beta', doneText: "You're in. Here is the link:", doneNote: 'Open the link in Safari, tap Share, then Add to Home Screen. Use that icon to open the app so your feedback comes with your phone details.', modelLabel: 'iPhone model', iosLabel: 'iOS version' },
  ],
};
export const pageBlocks = (l) => (Array.isArray(l.blocks) ? l.blocks : DEFAULT_PAGES[l.slug] || []);

const paras = (t) => String(t || '').split(/\n+/).map((x) => x.trim()).filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join('');
const h2 = (t) => (t ? `<h2 class="serif">${esc(t)}</h2>` : '');
const imgOk = (u) => /^(\/|https:\/\/)/.test(u || '');

function blockHtml(b, l) {
  if (b.type === 'text') return `<section class="blk blk-text">${h2(b.heading)}${paras(b.body)}</section>`;
  if (b.type === 'image') {
    const imgs = (b.images || []).filter((i) => imgOk(i.src));
    if (!imgs.length) return '';
    return `<figure class="blk blk-image n${imgs.length} sz-${['small', 'medium'].includes(b.size) ? b.size : 'large'}"><div class="imgrow">${imgs.map((i) => `<img src="${esc(i.src)}" alt="${esc(i.alt || b.caption || '')}" loading="lazy">`).join('')}</div>${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ''}</figure>`;
  }
  if (b.type === 'features') {
    const items = (b.items || []).filter((i) => i.title || i.text);
    if (!b.heading && !items.length) return '';
    return `<section class="blk blk-features">${h2(b.heading)}<div class="feats">${items.map((i) => `<div class="feat">${i.title ? `<h3>${esc(i.title)}</h3>` : ''}${i.text ? `<p>${esc(i.text)}</p>` : ''}</div>`).join('')}</div></section>`;
  }
  if (b.type === 'steps') {
    const items = (b.items || []).filter(Boolean);
    if (!b.heading && !items.length) return '';
    return `<section class="blk blk-steps">${h2(b.heading)}<ol class="how">${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ol></section>`;
  }
  if (b.type === 'video') {
    if (!YT_ID.test(b.id || '')) return '';
    return `<section class="blk blk-video">${h2(b.heading)}<div class="viewer">${ytFacade(b.id, b.heading || l.title)}</div>${b.caption ? `<p class="cap">${esc(b.caption)}</p>` : ''}</section>`;
  }
  if (b.type === 'button') {
    return /^https?:\/\//i.test(b.url || '') ? `<p class="blk blk-button"><a class="btn btn-primary" href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.label)}</a></p>` : '';
  }
  if (b.type === 'beta') {
    return `<section class="blk blk-beta" id="beta" data-beta-box>
  ${h2(b.heading)}${b.text ? `<p>${esc(b.text)}</p>` : ''}
  <form class="beta-form" data-beta data-slug="${esc(l.slug)}" novalidate>
    <div class="beta-row">
      <label>${esc(b.modelLabel || 'iPhone model')}<input name="model" type="text" maxlength="60" autocomplete="off" required></label>
      <label>${esc(b.iosLabel || 'iOS version')}<input name="ios" type="text" maxlength="30" autocomplete="off" required></label>
    </div>
    <label>Email<input name="email" type="email" maxlength="120" autocomplete="email" required></label>
    <button class="btn btn-primary" type="submit">${esc(b.submitLabel || 'Join the beta')}</button>
    <p class="beta-fine">Your email will also be added to the StruckDuck email list. Unsubscribe anytime.</p>
    <p class="beta-msg" data-msg role="status"></p>
  </form>
  <div class="beta-done" data-done hidden><p>${esc(b.doneText || "You're in. Here is the link:")}</p><a class="btn btn-primary" data-link href="#" target="_blank" rel="noopener">Open</a>${b.doneNote ? `<p class="beta-note">${esc(b.doneNote)}</p>` : ''}</div>
</section>`;
  }
  return '';
}

function renderAppListing(l) {
  const blocks = pageBlocks(l);
  const beta = blocks.find((b) => b.type === 'beta');
  const buttonUrl = safeUrl(l.buttonUrl);
  const external = /^https?:/i.test(buttonUrl);
  const intro = (l.description || []).length ? l.description : [];
  const top = beta
    ? `<a class="btn btn-primary" href="#beta" data-beta-top>${esc(beta.topLabel || 'Join the beta')}</a>`
    : l.buttonText && l.buttonUrl
      ? `<a class="btn btn-primary" href="${esc(buttonUrl)}"${external ? ' target="_blank" rel="noopener"' : ''}>${esc(l.buttonText)}</a>`
      : '';
  const body = `${menu()}
${header()}
<main class="wrap listing-page app-page">
  <a class="back" href="/">← All projects</a>
  ${validMedia(l).length ? `<div class="app-gallery">${galleryHtml(l)}</div>` : ''}
  <div class="app-head">
    <span class="chip chip-static">${esc(tagText(l))}</span>
    <h1 class="serif">${esc(l.title)}</h1>
    ${intro.length ? intro.map((p) => `<p class="intro">${esc(p)}</p>`).join('') : `<p class="intro">${esc(l.descriptor)}</p>`}
    ${l.price ? `<div class="price">${esc(l.price)}</div>` : ''}
    ${versionUrl(l) ? `<p class="app-ver" data-version-url="${esc(versionUrl(l))}" hidden>Current version <b data-ver></b></p>` : ''}
    ${top}
  </div>
  <div class="blocks">${blocks.map((b) => blockHtml(b, l)).join('\n')}</div>
</main>
${signup('compact')}`;
  return layout({ title: `${l.title} | StruckDuck`, description: l.descriptor, body });
}

// Feedback page for an app with a beta. `who` is the tester ({ model, ios, tag }) or null when the link had no valid tag.
const KIND_LABEL = { bug: 'Bug', idea: 'Idea', question: 'Question', log: 'Clone log' };
const when = (t) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(t || '')); if (!m) return ''; const mo = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(m[2]) - 1]; return `${mo} ${Number(m[3])}, ${m[1]}`; };
function threadHtml(notes) {
  if (!notes || !notes.length) return '';
  return `<section class="fb-thread" aria-label="Your notes"><h2 class="serif">Your notes</h2>
${notes.map((n) => `<article class="fb-note-card">
    <div class="fb-note-top"><span class="fb-note-kind">${esc(KIND_LABEL[n.kind] || n.kind)}</span><span class="fb-when">${esc(when(n.created_at))}</span></div>
    ${n.kind === 'log' ? `<details class="fb-logdet"><summary>Clone log, ${[...n.message].length.toLocaleString('en-US')} characters</summary><pre class="fb-logtext">${esc(n.message)}</pre></details>` : `<p class="fb-note-msg">${esc(n.message)}</p>`}
    ${(n.images || []).length ? `<div class="fb-note-shots">${n.images.map((i) => `<a href="${esc(i)}" target="_blank" rel="noopener"><img src="${esc(i)}" alt="Your screenshot" loading="lazy"></a>`).join('')}</div>` : ''}
    ${n.reply ? `<div class="fb-reply"><div class="fb-note-top"><span class="fb-reply-by">Josh replied</span><span class="fb-when">${esc(when(n.replied_at))}</span></div><p class="fb-note-msg">${esc(n.reply)}</p></div>` : ''}
  </article>`).join('\n')}
</section>`;
}

export function renderFeedbackOpen(l, version) {
  if (isPrint(l) || pageBlocks(l).some((b) => b.type === 'beta')) return null;
  const inner = `<h1 class="serif">Feedback for ${esc(l.title)}</h1>
  <p class="fb-note">Found a bug, have an idea or a question? Tell me here. You don't need to sign up.</p>
  <form class="fb-form" data-feedback data-slug="${esc(l.slug)}" data-tag="" data-v="${esc(version || '')}" novalidate>
    <fieldset class="fb-kind"><legend>What is it?</legend>
      <label><input type="radio" name="kind" value="bug" checked> Bug</label>
      <label><input type="radio" name="kind" value="idea"> Idea</label>
      <label><input type="radio" name="kind" value="question"> Question</label>
    </fieldset>
    <label class="fb-field">Your feedback<textarea name="message" rows="7" maxlength="4000" required></textarea></label>
    <label class="fb-field">Email (optional, only if you'd like a reply)<input type="email" name="email" maxlength="120" autocomplete="email"></label>
    <button class="btn btn-primary" type="submit">Send feedback</button>
    <p class="beta-msg" data-msg role="status"></p>
  </form>
  <div class="fb-done" data-fb-done hidden><h2 class="serif">Thanks!</h2><p class="fb-note">I read every note.</p><button class="btn btn-primary" type="button" data-fb-again>Send more feedback</button></div>`;
  const body = `${menu()}
${header()}
<main class="wrap listing-page feedback-page">
  <a class="back" href="/${esc(l.slug)}">← ${esc(l.title)}</a>
  ${inner}
</main>
${signup('compact')}`;
  return layout({ title: `Feedback | ${l.title} | StruckDuck`, description: `Send feedback on ${l.title}.`, body, noindex: true });
}

export function renderFeedback(l, who, version, notes, logMode) {
  if (!pageBlocks(l).some((b) => b.type === 'beta')) return null;
  const inner = who
    ? `<h1 class="serif">${logMode ? 'Send a clone log' : `Feedback for ${esc(l.title)}`}</h1>
  <p class="fb-who">Sending as: ${esc(who.model)}, iOS ${esc(who.ios)}</p>
  ${logMode ? '' : threadHtml(notes)}
  ${logMode ? '' : `<h2 class="serif fb-new">${notes && notes.length ? 'Send a new note' : 'Send a note'}</h2>`}
  <form class="fb-form" data-feedback data-slug="${esc(l.slug)}" data-tag="${esc(who.tag)}" data-v="${esc(version || '')}" novalidate>
    ${logMode ? `<input type="hidden" name="kind" value="log">
    <div class="fb-paste" data-paste-area>
      <button class="btn btn-primary" type="button" data-paste>Paste Clone Log</button>
      <p class="fb-note">Copy the clone log in the app first, then tap this button.</p>
      <button class="fb-link" type="button" data-manual hidden>Paste into a box instead</button>
    </div>
    <div class="fb-field" data-logfield hidden><span class="fb-lab" data-logcount></span><textarea class="fb-logbox" name="message" rows="16" maxlength="200000" readonly spellcheck="false" autocapitalize="off" autocorrect="off" aria-label="Clone log"></textarea></div>` : `<fieldset class="fb-kind"><legend>What is it?</legend>
      <label><input type="radio" name="kind" value="bug" checked> Bug</label>
      <label><input type="radio" name="kind" value="idea"> Idea</label>
      <label><input type="radio" name="kind" value="question"> Question</label>
    </fieldset>
    <label class="fb-field">Your feedback<textarea name="message" rows="7" maxlength="4000" required></textarea></label>
    <div class="fb-field"><span class="fb-lab">Screenshots (optional, up to 3)</span>
      <input type="file" name="shots" accept="image/jpeg,image/png,image/webp,image/gif" multiple data-shots>
      <div class="fb-prev" data-prev></div></div>`}
    <div class="fb-actions"><button class="btn btn-primary" type="submit"${logMode ? ' hidden' : ''}>Send feedback</button>${logMode ? '<button class="btn btn-outline" type="button" data-repaste hidden>Paste again</button>' : ''}</div>
    <p class="beta-msg" data-msg role="status"></p>
  </form>
  <div class="fb-done" data-fb-done hidden><h2 class="serif">Thanks!</h2><p class="fb-note">I read every note. Check back here from Feedback center for my reply.</p><p class="fb-done-links"><a class="btn btn-outline" href="">See your notes</a></p><button class="btn btn-primary" type="button" data-fb-again>Send more feedback</button></div>`
    : `<h1 class="serif">Feedback is for beta testers</h1>
  <p class="fb-note">Open this page from the feedback button in the app, using the link you got when you joined the beta.</p>
  <p><a class="btn btn-primary" href="/${esc(l.slug)}#beta">Join the free beta</a></p>`;
  const body = `${menu()}
${header()}
<main class="wrap listing-page feedback-page">
  <a class="back" href="/${esc(l.slug)}">← ${esc(l.title)}</a>
  ${inner}
</main>
${signup('compact')}`;
  return layout({ title: `Feedback | ${l.title} | StruckDuck`, description: `Send feedback on ${l.title}.`, body, noindex: true });
}

export function renderListing(l, site) {
  if (!isPrint(l)) return renderAppListing(l);

  const cults = safeUrl(site.cultsUrl);
  const buttonUrl = safeUrl(l.buttonUrl);
  const external = /^https?:/i.test(buttonUrl);
  const about = (l.description || []).length
    ? `<section class="about">
    <h2 class="serif">About</h2>
    ${(l.description || []).map((p) => `<p>${esc(p)}</p>`).join('\n    ')}
  </section>`
    : '';
  const body = `${menu()}
${header()}
<main class="wrap listing-page">
  <a class="back" href="/">← All projects</a>
  <div class="listing">
    <div class="area-gallery">${galleryHtml(l)}</div>
    <aside class="area-aside">
      <span class="chip chip-static">${esc(tagText(l))}</span>
      <h1 class="serif">${esc(l.title)}</h1>
      <p class="descriptor">${esc(l.descriptor)}</p>
      ${l.price ? `<div class="price">${esc(l.price)}</div>` : ''}
      <a class="btn btn-primary" href="${esc(buttonUrl)}"${external ? ' target="_blank" rel="noopener"' : ''}>${esc(l.buttonText || 'Open')}</a>
      <a class="btn btn-outline" href="#signup">Get new tools by email</a>
    </aside>
    <div class="area-about">${about}</div>
  </div>
  ${isPrint(l) ? `<p class="cults-all"><a class="btn btn-outline-orange" href="${esc(cults)}" rel="noopener">See all 3D prints on Cults3D</a></p>` : ''}
</main>
${signup('compact')}`;
  return layout({
    title: `${l.title} | StruckDuck`,
    description: l.descriptor,
    body,
  });
}

export function renderNotFound() {
  const body = `${menu()}
${header()}
<main class="wrap listing-page">
  <h1 class="serif" style="font-size:40px">That page isn't here.</h1>
  <p class="descriptor" style="margin-top:12px"><a href="/" style="text-decoration:underline">Back to all projects</a></p>
</main>
${signup('compact')}`;
  return layout({ title: 'Not found | StruckDuck', description: 'Page not found.', body });
}
