import { shell } from '../_lib/html.js';
import { allListings } from '../_lib/db.js';
import { listFeedback, deleteFeedback, setReply, toCsv } from '../_lib/feedback.js';
import { deleteUploads, KEY } from '../_lib/uploads.js';
import { esc } from '../../src/render.mjs';

const KIND = { bug: 'Bug', idea: 'Idea', question: 'Question' };

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const app = (url.searchParams.get('app') || '').toLowerCase();
  const [rows, listings, all] = await Promise.all([listFeedback(env, app), allListings(env), listFeedback(env, '')]);
  const titles = Object.fromEntries(listings.map((l) => [l.slug, l.title]));
  if (url.searchParams.get('csv')) {
    return new Response(toCsv(rows, titles, url.origin), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="beta-feedback.csv"', 'Cache-Control': 'no-store' },
    });
  }
  const apps = [...new Set(all.map((r) => r.slug))];
  const filter = apps.length > 1
    ? `<div class="pills">${['', ...apps].map((s) => `<a class="pill${s === app ? ' on' : ''}" href="/admin/feedback${s ? `?app=${esc(s)}` : ''}">${s ? esc(titles[s] || s) : 'All apps'}</a>`).join('')}</div>`
    : '';
  const card = (r) => `<article class="fb-card" id="n${r.id}">
  <div class="fb-top"><span class="fb-kindtag fb-${esc(r.kind)}">${esc(KIND[r.kind] || r.kind)}</span><b>${esc(titles[r.slug] || r.slug)}</b>
   <span class="hint">${esc(r.created_at)} UTC${r.app_version ? ` · app version ${esc(r.app_version)}` : ''}</span></div>
  <p class="fb-msg">${esc(r.message)}</p>
  ${r.images.length ? `<div class="fb-shots">${r.images.map((i) => `<a href="${esc(i)}" target="_blank" rel="noopener"><img src="${esc(i)}" alt="Screenshot" loading="lazy"></a>`).join('')}</div>` : ''}
  ${r.reply ? `<div class="fb-yours"><span class="hint">Your reply, ${esc(r.replied_at)} UTC</span><p class="fb-msg">${esc(r.reply)}</p></div>` : '<span class="fb-wait">Waiting for your reply</span>'}
  <form class="fb-replyform" method="post" action="/admin/feedback"><input type="hidden" name="action" value="reply"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="app" value="${esc(app)}">
   <textarea name="reply" rows="3" maxlength="4000" placeholder="Write a reply. They see it the next time they open Feedback center.">${esc(r.reply || '')}</textarea>
   <div class="fb-replybtns"><button class="btn-line" type="submit">${r.reply ? 'Update reply' : 'Send reply'}</button>${r.reply ? `<button class="btn-quiet" type="submit" name="clear" value="1" data-confirm="Remove your reply?">Remove reply</button>` : ''}</div></form>
  <div class="fb-bot"><span class="hint">${esc(r.model)}, iOS ${esc(r.ios)} · ${esc(r.email)}</span>
   <form method="post" action="/admin/feedback" data-confirm="Delete this feedback and its screenshots?"><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="app" value="${esc(app)}"><button class="btn-quiet" type="submit">Delete</button></form></div>
</article>`;
  const body = `<div class="a-title"><div><h1>Feedback</h1><p class="hint">${rows.length} ${rows.length === 1 ? 'message' : 'messages'}${app ? ` for ${esc(titles[app] || app)}` : ''}, newest first.</p></div>
  <a class="btn-line" href="/admin/feedback?csv=1${app ? `&app=${esc(app)}` : ''}">Download CSV</a></div>
${filter}
${rows.length ? `<div class="fb-list">${rows.map(card).join('')}</div>` : '<p class="hint">No feedback yet.</p>'}`;
  return shell('Feedback', body, { active: 'feedback' });
}

export async function onRequestPost({ request, env }) {
  const form = await request.formData();
  const id = Number(form.get('id'));
  const action = String(form.get('action') || '');
  const app = String(form.get('app') || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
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
  return new Response(null, { status: 303, headers: { Location: '/admin/feedback' + (app ? '?app=' + app : '') + hash } });
}
