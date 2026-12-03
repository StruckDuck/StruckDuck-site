// Beta feedback, stored in D1. The table is created the first time it is needed.
async function ensure(env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS beta_feedback (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       slug TEXT NOT NULL,
       tag TEXT NOT NULL,
       email TEXT NOT NULL,
       model TEXT NOT NULL,
       ios TEXT NOT NULL,
       kind TEXT NOT NULL,
       message TEXT NOT NULL,
       images TEXT NOT NULL DEFAULT '[]',
       app_version TEXT NOT NULL DEFAULT '',
       created_at TEXT NOT NULL DEFAULT (datetime('now'))
     )`
  ).run();
}

export async function recentCount(env, tag, hours = 24) {
  await ensure(env);
  const r = await env.DB.prepare(`SELECT COUNT(*) AS n FROM beta_feedback WHERE tag = ? AND created_at > datetime('now', ?)`).bind(tag, `-${hours} hours`).first();
  return r ? r.n : 0;
}

export async function addFeedback(env, f) {
  await ensure(env);
  await env.DB.prepare(
    `INSERT INTO beta_feedback (slug, tag, email, model, ios, kind, message, images, app_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(f.slug, f.tag, f.email, f.model, f.ios, f.kind, f.message, JSON.stringify(f.images || []), f.appVersion || '').run();
}

export async function listFeedback(env, slug) {
  await ensure(env);
  const q = slug
    ? env.DB.prepare('SELECT * FROM beta_feedback WHERE slug = ? ORDER BY id DESC LIMIT 500').bind(slug)
    : env.DB.prepare('SELECT * FROM beta_feedback ORDER BY id DESC LIMIT 500');
  return (await q.all()).results.map((r) => ({ ...r, images: safeList(r.images) }));
}

const safeList = (s) => { try { const v = JSON.parse(s); return Array.isArray(v) ? v : []; } catch { return []; } };

// Removes the row and returns its image paths so the caller can delete the files.
export async function deleteFeedback(env, id) {
  await ensure(env);
  const r = await env.DB.prepare('SELECT images FROM beta_feedback WHERE id = ?').bind(id).first();
  await env.DB.prepare('DELETE FROM beta_feedback WHERE id = ?').bind(id).run();
  return r ? safeList(r.images) : [];
}

const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};
export const toCsv = (rows, titles, origin) =>
  ['App,Type,Message,iPhone model,iOS version,App version,Email,Screenshots,Sent'].concat(
    rows.map((r) => [titles[r.slug] || r.slug, r.kind, r.message, r.model, r.ios, r.app_version, r.email, r.images.map((i) => origin + i).join(' '), r.created_at].map(csvCell).join(','))
  ).join('\n') + '\n';
