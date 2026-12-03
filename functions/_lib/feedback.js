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
  // Replies from Josh. Older tables get the columns once.
  const cols = (await env.DB.prepare('PRAGMA table_info(beta_feedback)').all()).results || [];
  if (!cols.some((c) => c.name === 'reply')) await env.DB.prepare("ALTER TABLE beta_feedback ADD COLUMN reply TEXT NOT NULL DEFAULT ''").run();
  if (!cols.some((c) => c.name === 'seen')) await env.DB.prepare('ALTER TABLE beta_feedback ADD COLUMN seen INTEGER NOT NULL DEFAULT 0').run();
  if (!cols.some((c) => c.name === 'replied_at')) await env.DB.prepare("ALTER TABLE beta_feedback ADD COLUMN replied_at TEXT NOT NULL DEFAULT ''").run();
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

// One row per tester (per app), with how many notes are unread. Unread first, then most recent.
export async function listThreads(env, slug) {
  await ensure(env);
  const sql = `SELECT slug, tag, email, model, ios, COUNT(*) AS n, SUM(CASE WHEN seen = 0 THEN 1 ELSE 0 END) AS unread, MAX(id) AS last_id, MAX(created_at) AS last_at
    FROM beta_feedback ${slug ? 'WHERE slug = ?' : ''} GROUP BY slug, tag ORDER BY unread DESC, last_id DESC LIMIT 500`;
  const q = slug ? env.DB.prepare(sql).bind(slug) : env.DB.prepare(sql);
  return (await q.all()).results;
}

export async function unreadTotal(env) {
  await ensure(env);
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM beta_feedback WHERE seen = 0').first();
  return r ? r.n : 0;
}

// All notes from one tester, oldest first, full rows.
export async function threadForTag(env, tag) {
  await ensure(env);
  const rows = (await env.DB.prepare('SELECT * FROM beta_feedback WHERE tag = ? ORDER BY id ASC LIMIT 500').bind(tag).all()).results;
  return rows.map((r) => ({ ...r, images: safeList(r.images) }));
}

export async function markSeen(env, tag) {
  await ensure(env);
  await env.DB.prepare('UPDATE beta_feedback SET seen = 1 WHERE tag = ? AND seen = 0').bind(tag).run();
}

// One tester's notes, oldest first, so the newest is last.
export async function listForTag(env, slug, tag) {
  await ensure(env);
  const rows = (await env.DB.prepare('SELECT id, kind, message, images, reply, replied_at, created_at FROM beta_feedback WHERE slug = ? AND tag = ? ORDER BY id ASC LIMIT 200').bind(slug, tag).all()).results;
  return rows.map((r) => ({ ...r, images: safeList(r.images) }));
}

// Saves (or clears, when empty) the reply to one note.
export async function setReply(env, id, text) {
  await ensure(env);
  const t = String(text || '').replace(/\r/g, '').trim().slice(0, 4000);
  await env.DB.prepare("UPDATE beta_feedback SET reply = ?, replied_at = CASE WHEN ? = '' THEN '' ELSE datetime('now') END WHERE id = ?").bind(t, t, id).run();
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
  ['App,Type,Message,Reply,iPhone model,iOS version,App version,Email,Screenshots,Sent'].concat(
    rows.map((r) => [titles[r.slug] || r.slug, r.kind, r.message, r.reply || '', r.model, r.ios, r.app_version, r.email, r.images.map((i) => origin + i).join(' '), r.created_at].map(csvCell).join(','))
  ).join('\n') + '\n';
