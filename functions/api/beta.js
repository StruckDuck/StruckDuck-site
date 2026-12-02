import { getPublished } from '../_lib/db.js';
import { addSignup, hasSignup } from '../_lib/beta.js';
import { pageBlocks } from '../../src/render.mjs';

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Beta signup from an app page. Only works for a published app whose page has a signup block.
export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: 'Not allowed.' }, 403);
  let body;
  try {
    const text = await request.text();
    if (text.length > 4000) return json({ error: 'That was too long.' }, 413);
    body = JSON.parse(text);
  } catch { return json({ error: 'Something went wrong. Try again.' }, 400); }
  if (!body || typeof body !== 'object') return json({ error: 'Something went wrong. Try again.' }, 400);
  if (body.hp_trap) return json({ error: 'Something went wrong. Try again.' }, 400); // hidden trap field filled in: a bot

  const slug = String(body.slug || '').toLowerCase();
  if (body.check) {
    // A returning visitor: if this email has joined, hand back the current app link.
    const em = String(body.email || '').trim().toLowerCase().slice(0, 120);
    const lp = await getPublished(env, slug);
    if (!lp || !EMAIL.test(em) || !(await hasSignup(env, slug, em))) return json({ error: 'Not found.' }, 404);
    return json({ ok: true, url: lp.buttonUrl, label: lp.buttonText || 'Open the app' });
  }
  const model = String(body.model || '').trim().slice(0, 60);
  const ios = String(body.ios || '').trim().slice(0, 30);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 120);
  if (!model || !ios) return json({ error: 'Fill in all three boxes.' }, 422);
  if (!EMAIL.test(email)) return json({ error: 'That email address doesn\'t look right.' }, 422);

  const l = await getPublished(env, slug);
  if (!l || !pageBlocks(l).some((b) => b.type === 'beta')) return json({ error: 'This beta isn\'t open.' }, 404);
  try {
    if ((await addSignup(env, { slug, model, ios, email })) === 'full') return json({ error: 'The beta is full right now.' }, 503);
  } catch { return json({ error: 'Something went wrong. Try again.' }, 500); }
  return json({ ok: true, url: l.buttonUrl, label: l.buttonText || 'Open the app' });
}
