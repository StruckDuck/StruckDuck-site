import { shell } from '../_lib/html.js';
import { allListings } from '../_lib/db.js';
import { listSignups, deleteSignup, toCsv } from '../_lib/beta.js';
import { esc, pageBlocks } from '../../src/render.mjs';

export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams;
  const app = (q.get('app') || '').toLowerCase();
  const [rows, listings] = await Promise.all([listSignups(env, app || ''), allListings(env)]);
  const titles = Object.fromEntries(listings.map((l) => [l.slug, l.title]));
  if (q.get('csv')) {
    return new Response(toCsv(rows, titles), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="beta-signups.csv"', 'Cache-Control': 'no-store' },
    });
  }
  const apps = [...new Set((await listSignups(env, '')).map((r) => r.slug))];
  const filter = apps.length > 1
    ? `<div class="pills">${['', ...apps].map((s) => `<a class="pill${s === app ? ' on' : ''}" href="/admin/beta${s ? `?app=${esc(s)}` : ''}">${s ? esc(titles[s] || s) : 'All apps'}</a>`).join('')}</div>`
    : '';
  const links = listings.filter((l) => pageBlocks(l).some((b) => b.type === 'beta')).map((l) => {
    const live = l.status === 'published' ? '' : ' (not published yet)';
    return l.buttonUrl
      ? `<li><b>${esc(l.title)}</b>${live}: after joining, people get the button "${esc(l.buttonText || 'Open the app')}" linking to <code>${esc(l.buttonUrl)}</code></li>`
      : `<li><b>${esc(l.title)}</b>${live}: <span class="bt-bad">no App link is saved.</span> People who join get no link. Set it in the listing's App link section.</li>`;
  }).join('');
  const body = `<div class="a-title"><div><h1>Beta signups</h1><p class="hint">${rows.length} ${rows.length === 1 ? 'person' : 'people'}${app ? ` for ${esc(titles[app] || app)}` : ''}.</p></div>
  <a class="btn-line" href="/admin/beta?csv=1${app ? `&app=${esc(app)}` : ''}">Download CSV</a></div>
${links ? `<ul class="bt-links">${links}</ul>` : ''}
${filter}
${rows.length ? `<div class="bt-wrap"><table class="bt">
<thead><tr><th>App</th><th>iPhone model</th><th>iOS</th><th>Email</th><th>Signed up</th><th></th></tr></thead>
<tbody>${rows.map((r) => `<tr><td>${esc(titles[r.slug] || r.slug)}</td><td>${esc(r.model)}</td><td>${esc(r.ios)}</td><td>${esc(r.email)}</td><td>${esc(r.created_at)}</td>
<td><form method="post" action="/admin/beta" data-confirm="Delete this signup?"><input type="hidden" name="id" value="${r.id}"><button class="btn-quiet" type="submit">Delete</button></form></td></tr>`).join('')}</tbody></table></div>` : '<p class="hint">No signups yet.</p>'}`;
  return shell('Beta signups', body, { active: 'beta' });
}

export async function onRequestPost({ request, env }) {
  const id = Number((await request.formData()).get('id'));
  if (Number.isInteger(id) && id > 0) await deleteSignup(env, id);
  return new Response(null, { status: 303, headers: { Location: '/admin/beta' } });
}
