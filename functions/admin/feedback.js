import { shell } from '../_lib/html.js';
import { allListings } from '../_lib/db.js';
import { listFeedback, listThreads, unreadTotal, threadForTag, markSeen, deleteFeedback, setReply, toCsv } from '../_lib/feedback.js';
import { deleteUploads, KEY } from '../_lib/uploads.js';
import { esc } from '../../src/render.mjs';
import { TAG } from '../_lib/beta.js';

const KIND = { bug: 'Bug', idea: 'Idea', question: 'Question' };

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
  if (TAG.test(tag)) {
    const notes = await threadForTag(env, tag);
    if (notes.length) return thread(notes, titles, env);
  }
  const threads = await listThreads(env, '');
  const row = (t) => `<a class="fb-person${t.unread ? ' unread' : ''}" href="/admin/feedback?t=${esc(t.tag)}">
   <span class="fb-pmain"><b>${esc(t.email)}</b><span class="hint">${esc(t.model)}, iOS ${esc(t.ios)}</span></span>
   <span class="fb-pmeta"><span class="hint">${t.n} ${t.n === 1 ? 'note' : 'notes'} · last ${esc(t.last_at)} UTC</span>${t.unread ? `<span class="bubble" title="Unread">${t.unread}</span>` : ''}</span>
  </a>`;
  const groups = new Map();
  for (const t of threads) { if (!groups.has(t.slug)) groups.set(t.slug, []); groups.get(t.slug).push(t); }
  const sections = [...groups.entries()]
    .map(([slug, list]) => ({ slug, title: titles[slug] || slug, list, unread: list.reduce((n, t) => n + (t.unread || 0), 0) }))
    .sort((x, y) => (y.unread > 0) - (x.unread > 0) || x.title.localeCompare(y.title));
  const section = (g) => `<section class="fb-app"><h2 class="fb-apphead">${esc(g.title)}${g.unread ? `<span class="bubble" title="Unread">${g.unread}</span>` : ''}<span class="hint">${g.list.length} ${g.list.length === 1 ? 'tester' : 'testers'}</span></h2>
  <div class="fb-people">${g.list.map(row).join('')}</div></section>`;
  const body = `<div class="a-title"><div><h1>Feedback</h1><p class="hint">${threads.length} ${threads.length === 1 ? 'tester has' : 'testers have'} written, grouped by app. Unread first.</p></div>
  <a class="btn-line" href="/admin/feedback?csv=1">Download CSV</a></div>
${sections.length ? sections.map(section).join('\n') : '<p class="hint">No feedback yet.</p>'}`;
  return shell('Feedback', body, { active: 'feedback' });
}

async function thread(notes, titles, env) {
  const first = notes[0];
  const card = (r) => `<article class="fb-card${r.seen ? '' : ' fb-new'}" id="n${r.id}">
  <div class="fb-top"><span class="fb-kindtag fb-${esc(r.kind)}">${esc(KIND[r.kind] || r.kind)}</span>
   <span class="hint">${esc(r.created_at)} UTC${r.app_version ? ` · app version ${esc(r.app_version)}` : ''}</span>${r.seen ? '' : '<span class="bubble">New</span>'}</div>
  <p class="fb-msg">${esc(r.message)}</p>
  ${r.images.length ? `<div class="fb-shots">${r.images.map((i) => `<a href="${esc(i)}" target="_blank" rel="noopener"><img src="${esc(i)}" alt="Screenshot" loading="lazy"></a>`).join('')}</div>` : ''}
  ${r.reply ? `<div class="fb-yours"><span class="hint">Your reply, ${esc(r.replied_at)} UTC</span><p class="fb-msg">${esc(r.reply)}</p></div>` : '<span class="fb-wait">Waiting for your reply</span>'}
  <form class="fb-replyform" method="post" action="/admin/feedback"><input type="hidden" name="action" value="reply"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="t" value="${esc(r.tag)}">
   <textarea name="reply" rows="3" maxlength="4000" placeholder="Write a reply. They see it the next time they open Feedback center.">${esc(r.reply || '')}</textarea>
   <div class="fb-replybtns"><button class="btn-line" type="submit">${r.reply ? 'Update reply' : 'Send reply'}</button>${r.reply ? `<button class="btn-quiet" type="submit" name="clear" value="1" data-confirm="Remove your reply?">Remove reply</button>` : ''}</div></form>
  <div class="fb-bot"><span class="hint"></span>
   <form method="post" action="/admin/feedback" data-confirm="Delete this note and its screenshots?"><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="t" value="${esc(r.tag)}"><button class="btn-quiet" type="submit">Delete</button></form></div>
</article>`;
  const body = `<p><a class="hint" href="/admin/feedback">← All testers</a></p>
<div class="a-title"><div><h1>${esc(first.email)}</h1><p class="hint">${esc(titles[first.slug] || first.slug)} · ${esc(first.model)}, iOS ${esc(first.ios)} · ${notes.length} ${notes.length === 1 ? 'note' : 'notes'}, oldest first.</p></div></div>
<div class="fb-list">${notes.map(card).join('')}</div>`;
  const res = shell(first.email, body, { active: 'feedback' });
  await markSeen(env, first.tag);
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
