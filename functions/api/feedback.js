import { getPublished } from '../_lib/db.js';
import { signupByTag } from '../_lib/beta.js';
import { addFeedback, recentCount, recentCountByIp } from '../_lib/feedback.js';
import { detectImage, newKey, deleteUploads } from '../_lib/uploads.js';
import { pageBlocks, isPrint } from '../../src/render.mjs';

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const KINDS = ['bug', 'idea', 'question'];
const LOG_MAX = 200000; // a pasted clone log can be long; keep all of it
const MAX_SHOTS = 3;
const MAX_SHOT_BYTES = 6 * 1024 * 1024;
const MAX_PER_DAY = 20;
const MAX_ANON_PER_DAY = 8;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

async function hashIp(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + '|' + (env.SESSION_SECRET || '')));
  return [...new Uint8Array(buf)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Feedback from anyone, for apps without a beta. Text only, with an optional email for a reply.
async function anonymous(request, env, get, slug) {
  const l = await getPublished(env, slug);
  if (!l || isPrint(l) || pageBlocks(l).some((b) => b.type === 'beta')) return json({ error: 'Feedback isn\'t open for this app.' }, 404);
  const kind = KINDS.includes(get('kind')) ? get('kind') : '';
  const message = get('message').replace(/\r/g, '').trim().slice(0, 4000);
  const email = get('email').trim().slice(0, 120);
  if (!kind) return json({ error: 'Choose bug, idea or question.' }, 422);
  if (!message) return json({ error: 'Write your feedback first.' }, 422);
  if (email && !EMAIL.test(email)) return json({ error: 'That email address does not look right. Fix it or leave it blank.' }, 422);
  const ipHash = await hashIp(request, env);
  try {
    if ((await recentCountByIp(env, ipHash)) >= MAX_ANON_PER_DAY) return json({ error: 'That is a lot of feedback for one day. Try again tomorrow.' }, 429);
    await addFeedback(env, { slug, tag: '', email, model: '', ios: '', kind, message, images: [], appVersion: get('v').trim().slice(0, 40), ipHash });
  } catch (e) {
    return json({ error: 'Your feedback could not be saved: ' + String((e && e.message) || e).slice(0, 140) }, 500);
  }
  return json({ ok: true });
}

// Feedback from a beta tester. Only works with a tag that belongs to a real signup.
export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: 'Not allowed.' }, 403);
  if (Number(request.headers.get('Content-Length') || 0) > 24 * 1024 * 1024) return json({ error: 'That was too big. Try fewer or smaller screenshots.' }, 413);
  let form;
  try { form = await request.formData(); } catch { return json({ error: 'Something went wrong. Try again.' }, 400); }
  const get = (k) => (typeof form.get(k) === 'string' ? form.get(k) : '');

  if (!(Number(get('waited')) >= 1500)) return json({ error: 'That was too quick. Wait a second and try again.' }, 400);
  const slug = get('slug').toLowerCase();
  const tagIn = get('t').trim().toLowerCase();
  if (!tagIn) return anonymous(request, env, get, slug);
  const signup = await signupByTag(env, slug, tagIn);
  if (!signup) return json({ error: 'Feedback is for beta testers. Open this page from the app.' }, 403);
  const l = await getPublished(env, slug);
  if (!l || !pageBlocks(l).some((b) => b.type === 'beta')) return json({ error: 'Feedback isn\'t open for this app.' }, 404);

  const kind = KINDS.includes(get('kind')) || get('kind') === 'log' ? get('kind') : '';
  const message = get('message').replace(/\r/g, '').trim().slice(0, kind === 'log' ? LOG_MAX : 4000);
  if (!kind) return json({ error: 'Choose bug, idea or question.' }, 422);
  if (!message) return json({ error: kind === 'log' ? 'Paste your clone log first.' : 'Write your feedback first.' }, 422);
  if ((await recentCount(env, signup.tag)) >= MAX_PER_DAY) return json({ error: 'That is a lot of feedback for one day. Try again tomorrow.' }, 429);

  const files = form.getAll('shot').filter((f) => f && typeof f !== 'string' && typeof f.arrayBuffer === 'function' && f.size > 0).slice(0, MAX_SHOTS);
  if (files.length && !env.IMAGES) return json({ error: 'Screenshots are not available right now. Send it without them.' }, 503);
  const stored = [];
  try {
    for (const f of files) {
      if (f.size > MAX_SHOT_BYTES) throw new Error('A screenshot is over 6 MB.');
      const buf = await f.arrayBuffer();
      const kindImg = detectImage(buf);
      if (!kindImg) throw new Error('Screenshots must be JPG, PNG, WebP or GIF images.');
      const key = newKey(kindImg.ext);
      await env.IMAGES.put('u/' + key, buf, { httpMetadata: { contentType: kindImg.type } });
      stored.push(key);
    }
    await addFeedback(env, {
      slug, tag: signup.tag, email: signup.email, model: signup.model, ios: signup.ios,
      kind, message, images: stored.map((k) => '/img/u/' + k), appVersion: get('v').trim().slice(0, 40),
    });
  } catch (e) {
    await deleteUploads(env, stored);
    const msg = String((e && e.message) || e);
    return json({ error: /screenshot/i.test(msg) ? msg : 'Your feedback could not be saved: ' + msg.slice(0, 140) }, /screenshot/i.test(msg) ? 422 : 500);
  }
  return json({ ok: true });
}
