import { renderFeedback, renderFeedbackOpen } from '../../src/render.mjs';
import { getPublished } from '../_lib/db.js';
import { signupByTag } from '../_lib/beta.js';
import { listForTag } from '../_lib/feedback.js';

// The feedback page. Apps with a beta need a tester's tag; other app pages get an open form.
export async function onRequestGet({ params, request, env, next }) {
  const slug = String(params.slug || '').toLowerCase();
  if (!/^[a-z0-9-]+$/.test(slug)) return next();
  const l = await getPublished(env, slug);
  if (!l) return next();
  const q = new URL(request.url).searchParams;
  const tag = String(q.get('t') || '').trim().toLowerCase();
  let signup = null;
  try { signup = await signupByTag(env, slug, tag); } catch { signup = null; }
  let notes = [];
  if (signup) { try { notes = await listForTag(env, slug, signup.tag); } catch { notes = []; } }
  const html = renderFeedback(l, signup ? { model: signup.model, ios: signup.ios, tag: signup.tag } : null, String(q.get('v') || '').slice(0, 40), notes, q.get('kind') === 'log');
  const out = html === null ? renderFeedbackOpen(l, String(q.get('v') || '').slice(0, 40)) : html;
  if (out === null) return next();
  return new Response(out, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
