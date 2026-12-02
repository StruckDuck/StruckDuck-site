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
}

// Returns 'ok' or 'full'. Signing up again with the same email updates the details.
export async function addSignup(env, { slug, model, ios, email }) {
  await ensure(env);
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM beta_signups').first();
  if (n && n.n >= MAX_ROWS) return 'full';
  await env.DB.prepare(
    `INSERT INTO beta_signups (slug, model, ios, email) VALUES (?, ?, ?, ?)
     ON CONFLICT (slug, email) DO UPDATE SET model = excluded.model, ios = excluded.ios`
  ).bind(slug, model, ios, email).run();
  return 'ok';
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
