import { shell } from '../_lib/html.js';
import { allListings } from '../_lib/db.js';
import { listFeedback, listThreads, listAnon, anonNote, markSeenId, unreadTotal, threadForTag, markSeen, deleteFeedback, setReply, toCsv } from '../_lib/feedback.js';
import { deleteUploads, KEY } from '../_lib/uploads.js';
import { esc } from '../../src/render.mjs';
import { TAG } from '../_lib/beta.js';

const KIND = { bug: 'Bug', idea: 'Idea', question: 'Question', log: 'Clone log' };

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  if (url.searchParams.get('count')) {
    return new Response(JSON.stringify({ unread: await unreadTotal(env) }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
  const app = (url.searchParams.get('app') || '').toLowerCase();
  const tag = (url.searchParams.get('t') || '').toLowerCase();
  const listings = await allListings(env);
  const titles = Object.fromEntries(listings.map((l) => [l.slug, l.title]));
  if (url.searchParams.get('csv')) {
    const rows = await listFeedback(env, app);
    return new Response(toCsv(rows, titles, url.origin), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="beta-feedback.csv"', 'Cache-Control': 'no-store' },
    });
  }
  const nid = Number(url.searchParams.get('n'));
  if (Number.isInteger(nid) && nid > 0) {
    const one = await anonNote(env, nid);
    if (one) return thread([one], titles, env, true);
  }
  if (TAG.test(tag)) {
    const notes = await threadForTag(env, tag);
    if (notes.length) return thread(notes, titles, env);
  }
  const threads = await listThreads(env, '');
  const anon = await listAnon(env);
  const row = (t) => `<a class="fb-person${t.unread ? ' unread' : ''}" href="/admin/feedback?t=${esc(t.tag)}">
   <span class="fb-pmain"><b>${esc(t.email)}</b><span class="hint">${esc(t.model)}, iOS ${esc(t.ios)}</span></span>
   <span class="fb-pmeta"><span class="hint">${t.n} ${t.n === 1 ? 'note' : 'notes'} · last ${esc(t.last_at)} UTC</span>${t.unread ? `<span class="bubble" title="Unread">${t.unread}</span>` : ''}</span>
  </a>`;
  const arow = (n) => `<a class="fb-person${n.seen ? '' : ' unread'}" href="/admin/feedback?n=${n.id}">
   <span class="fb-pmain"><span><span class="fb-kindtag fb-${esc(n.kind)}">${esc(KIND[n.kind] || n.kind)}</span> ${esc(n.message.length > 90 ? n.message.slice(0, 90) + '...' : n.message)}</span><span class="hint">Anonymous${n.email ? ` · ${esc(n.email)}` : ''}</span></span>
   <span class="fb-pmeta"><span class="hint">${esc(n.created_at)} UTC</span>${n.seen ? '' : '<span class="bubble">New</span>'}</span>
  </a>`;
  const groups = new Map();
  const grp = (slug) => { if (!groups.has(slug)) groups.set(slug, { slug, list: [], anon: [] }); return groups.get(slug); };
  for (const t of threads) grp(t.slug).list.push(t);
  for (const n of anon) grp(n.slug).anon.push(n);
  const sections = [...groups.values()]
    .map((g) => ({ ...g, title: titles[g.slug] || g.slug, last: Math.max(g.list[0] ? g.list[0].last_id : 0, g.anon[0] ? g.anon[0].id : 0), unread: g.list.reduce((n, t) => n + (t.unread || 0), 0) + g.anon.filter((n) => !n.seen).length }))
    .sort((x, y) => y.last - x.last);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const section = (g) => `<section class="fb-app"><h2 class="fb-apphead">${esc(g.title)}${g.unread ? `<span class="bubble" title="Unread">${g.unread}</span>` : ''}<span class="hint">${[g.list.length ? plural(g.list.length, 'tester', 'testers') : '', g.anon.length ? plural(g.anon.length, 'anonymous note', 'anonymous notes') : ''].filter(Boolean).join(', ')}</span></h2>
  ${g.list.length ? `<div class="fb-people">${g.list.map(row).join('')}</div>` : ''}
  ${g.anon.length ? `<div class="fb-people">${g.anon.map(arow).join('')}</div>` : ''}</section>`;
  const body = `<div class="a-title"><div><h1>Feedback</h1><p class="hint">${plural(threads.length, 'tester', 'testers')} and ${plural(anon.length, 'anonymous note', 'anonymous notes')}, grouped by app. Newest first.</p></div>
  <a class="btn-line" href="/admin/feedback?csv=1">Download CSV</a></div>
${sections.length ? sections.map(section).join('\n') : '<p class="hint">No feedback yet.</p>'}`;
  return shell('Feedback', body, { active: 'feedback' });
}

async function thread(notes, titles, env, isAnon) {
  const first = notes[0];
  const card = (r) => `<article class="fb-card${r.seen ? '' : ' fb-new'}" id="n${r.id}">
  <div class="fb-top"><span class="fb-kindtag fb-${esc(r.kind)}">${esc(KIND[r.kind] || r.kind)}</span>
   <span class="hint">${esc(r.created_at)} UTC${r.app_version ? ` · app version ${esc(r.app_version)}` : ''}</span>${r.seen ? '' : '<span class="bubble">New</span>'}</div>
  ${r.kind === 'log' ? `<div class="fb-logwrap"><div class="fb-logbar"><span class="hint">${[...r.message].length.toLocaleString('en-US')} characters, all of it shown below</span><button class="btn-quiet" type="button" data-copy>Copy log</button></div><pre class="fb-logtext">${esc(r.message)}</pre></div>` : `<p class="fb-msg">${esc(r.message)}</p>`}
  ${r.images.length ? `<div class="fb-shots">${r.images.map((i) => `<a href="${esc(i)}" target="_blank" rel="noopener"><img src="${esc(i)}" alt="Screenshot" loading="lazy"></a>`).join('')}</div>` : ''}
  ${isAnon ? (r.email ? `<p class="hint">Wants a reply at <a href="mailto:${esc(r.email)}">${esc(r.email)}</a></p>` : '<p class="hint">Anonymous, no email left.</p>') : ''}
  ${isAnon ? '' : r.reply ? `<div class="fb-yours"><span class="hint">Your reply, ${esc(r.replied_at)} UTC</span><p class="fb-msg">${esc(r.reply)}</p></div>` : '<span class="fb-wait">Waiting for your reply</span>'}
  ${isAnon ? '' : `<form class="fb-replyform" method="post" action="/admin/feedback"><input type="hidden" name="action" value="reply"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="t" value="${esc(r.tag)}">
   <textarea name="reply" rows="3" maxlength="4000" placeholder="Write a reply. They see it the next time they open Feedback center.">${esc(r.reply || '')}</textarea>
   <div class="fb-replybtns"><button class="btn-line" type="submit">${r.reply ? 'Update reply' : 'Send reply'}</button>${r.reply ? `<button class="btn-quiet" type="submit" name="clear" value="1" data-confirm="Remove your reply?">Remove reply</button>` : ''}</div></form>`}
  <div class="fb-bot"><span class="hint"></span>
   <form method="post" action="/admin/feedback" data-confirm="Delete this note and its screenshots?"><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="t" value="${esc(r.tag)}"><button class="btn-quiet" type="submit">Delete</button></form></div>
</article>`;
  const head = isAnon
    ? `<h1>Anonymous note</h1><p class="hint">${esc(titles[first.slug] || first.slug)}</p>`
    : `<h1>${esc(first.email)}</h1><p class="hint">${esc(titles[first.slug] || first.slug)} · ${esc(first.model)}, iOS ${esc(first.ios)} · ${notes.length} ${notes.length === 1 ? 'note' : 'notes'}, newest first.</p>`;
  const body = `<p><a class="hint" href="/admin/feedback">← All feedback</a></p>
<div class="a-title"><div>${head}</div></div>
<div class="fb-list">${notes.slice().reverse().map(card).join('')}</div>`;
  const res = shell(isAnon ? 'Anonymous note' : first.email, body, { active: 'feedback' });
  if (isAnon) await markSeenId(env, first.id); else await markSeen(env, first.tag);
  return res;
}

export async function onRequestPost({ request, env }) {
  const form = await request.formData();
  const id = Number(form.get('id'));
  const action = String(form.get('action') || '');
  const tag = String(form.get('t') || '').toLowerCase();
  let hash = '';
  if (Number.isInteger(id) && id > 0) {
    if (action === 'reply') {
      await setReply(env, id, form.get('clear') ? '' : String(form.get('reply') || ''));
      hash = '#n' + id;
    } else if (action === 'delete') {
      const imgs = await deleteFeedback(env, id);
      await deleteUploads(env, imgs.map((s) => s.replace('/img/u/', '')).filter((k) => KEY.test(k)));
    }
  }
  return new Response(null, { status: 303, headers: { Location: '/admin/feedback' + (TAG.test(tag) ? '?t=' + tag : '') + hash } });
}
