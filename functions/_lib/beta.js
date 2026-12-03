// Beta signups, stored in D1. The table is created the first time it is needed.
const MAX_ROWS = 5000;

async function ensure(env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS beta_signups (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       slug TEXT NOT NULL,
       model TEXT NOT NULL,
       ios TEXT NOT NULL,
       email TEXT NOT NULL,
       created_at TEXT NOT NULL DEFAULT (datetime('now')),
       UNIQUE (slug, email)
     )`
  ).run();
  // Older tables had no tag column. Add it once, then index it.
  const cols = (await env.DB.prepare('PRAGMA table_info(beta_signups)').all()).results || [];
  if (!cols.some((c) => c.name === 'tag')) await env.DB.prepare('ALTER TABLE beta_signups ADD COLUMN tag TEXT').run();
  await env.DB.prepare('CREATE UNIQUE INDEX IF NOT EXISTS beta_signups_tag ON beta_signups (tag)').run();
}

// A random, unguessable tag that stands for one signup (about 80 bits).
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
export function newTag() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => ALPHA[x % ALPHA.length]).join('');
}
export const TAG = /^[a-z0-9]{12,24}$/;

// Adds the tag to an app link, keeping anything already in the link.
export function withTag(url, tag) {
  try { const u = new URL(url); u.searchParams.set('t', tag); return u.toString(); } catch { return url; }
}

// Returns { status: 'ok', tag } or { status: 'full' }. Signing up again with the same
// email updates the details and keeps the same tag (older rows get a tag now).
export async function addSignup(env, { slug, model, ios, email }) {
  await ensure(env);
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM beta_signups').first();
  if (n && n.n >= MAX_ROWS) return { status: 'full' };
  await env.DB.prepare(
    `INSERT INTO beta_signups (slug, model, ios, email, tag) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (slug, email) DO UPDATE SET model = excluded.model, ios = excluded.ios`
  ).bind(slug, model, ios, email, newTag()).run();
  return { status: 'ok', tag: await tagFor(env, slug, email) };
}

// The tag for a signup, made now if the row never had one.
export async function tagFor(env, slug, email) {
  await ensure(env);
  const r = await env.DB.prepare('SELECT id, tag FROM beta_signups WHERE slug = ? AND email = ?').bind(slug, email).first();
  if (!r) return null;
  if (r.tag) return r.tag;
  const tag = newTag();
  await env.DB.prepare('UPDATE beta_signups SET tag = ? WHERE id = ? AND tag IS NULL').bind(tag, r.id).run();
  return (await env.DB.prepare('SELECT tag FROM beta_signups WHERE id = ?').bind(r.id).first()).tag;
}

export async function signupByTag(env, slug, tag) {
  if (!TAG.test(tag || '')) return null;
  await ensure(env);
  return (await env.DB.prepare('SELECT id, slug, model, ios, email, tag FROM beta_signups WHERE slug = ? AND tag = ?').bind(slug, tag).first()) || null;
}

export async function hasSignup(env, slug, email) {
  await ensure(env);
  return !!(await env.DB.prepare('SELECT 1 AS x FROM beta_signups WHERE slug = ? AND email = ?').bind(slug, email).first());
}

export async function listSignups(env, slug) {
  await ensure(env);
  const q = slug
    ? env.DB.prepare('SELECT * FROM beta_signups WHERE slug = ? ORDER BY id DESC').bind(slug)
    : env.DB.prepare('SELECT * FROM beta_signups ORDER BY id DESC');
  return (await q.all()).results;
}

export async function deleteSignup(env, id) {
  await ensure(env);
  await env.DB.prepare('DELETE FROM beta_signups WHERE id = ?').bind(id).run();
}

const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // keeps spreadsheets from running a cell as a formula
  return `"${s.replace(/"/g, '""')}"`;
};
export const toCsv = (rows, titles) =>
  ['App,iPhone model,iOS version,Email,Signed up'].concat(
    rows.map((r) => [titles[r.slug] || r.slug, r.model, r.ios, r.email, r.created_at].map(csvCell).join(','))
  ).join('\n') + '\n';
