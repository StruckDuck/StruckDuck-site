import { setStatus, deleteListing, getListing, readForm, allListings, allMedia, setOrder } from '../_lib/db.js';
import { isPrint } from '../../src/render.mjs';
import { uploadedKeys, deleteUploads } from '../_lib/uploads.js';

// Publish, unpublish, or delete from the list page.
export async function onRequestPost({ request, env }) {
  const form = await request.formData();
  const slug = String(form.get('slug') || '');
  const action = String(form.get('action') || '');
  const back = (msg) => new Response(null, { status: 303, headers: { Location: `/admin?msg=${msg}` } });
  const l = await getListing(env, slug);
  if (!l) return back('deleted');
  if (action === 'delete') { await deleteListing(env, slug); await deleteUploads(env, uploadedKeys(allMedia(l))); return back('deleted'); }
  if (action === 'move') {
    // Swap with the neighbour in the same group (same section and type), then renumber everything.
    const dir = String(form.get('dir')) === 'up' ? -1 : 1;
    const all = await allListings(env);
    const group = (x) => `${isPrint(x) ? 'p' : 'a'}:${x.type}`;
    const i = all.findIndex((x) => x.slug === slug);
    let j = i + dir;
    while (j >= 0 && j < all.length && group(all[j]) !== group(all[i])) j += dir;
    if (i > -1 && j >= 0 && j < all.length) {
      [all[i], all[j]] = [all[j], all[i]];
      await setOrder(env, all.map((x) => x.slug));
    }
    return back('moved');
  }
  if (action === 'unpublish') { await setStatus(env, slug, 'draft'); return back('unpublished'); }
  if (action === 'publish') {
    // Same completeness check as the form's Publish button.
    const f = new FormData();
    f.set('title', l.title); f.set('type', l.type);
    const known = l.format === 'App' || l.format === '3D print';
    f.set('formatChoice', known ? l.format : 'Other'); f.set('formatOther', known ? '' : l.format);
    f.set('descriptor', l.descriptor); f.set('price', l.price);
    f.set('buttonText', l.buttonText); f.set('buttonUrl', l.buttonUrl);
    const { errors } = readForm(f, { existing: l, intent: 'publish' });
    if (errors.length) {
      return new Response(null, { status: 303, headers: { Location: `/admin/listing/${slug}?incomplete=1` } });
    }
    await setStatus(env, slug, 'published');
    return back(!isPrint(l) && !l.banner ? 'published_nobanner' : 'published');
  }
  return back('deleted');
}
