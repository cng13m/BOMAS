import { json } from '../server/services.mjs';
import { artworkDetail, galleryPage } from '../server/public-data.mjs';

// Public responses can sit in browser and edge caches briefly; the studio refreshes the KV copy on save.
const publicCache = { 'Cache-Control': 'public, max-age=30, s-maxage=30' };

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
    const query = new URL(request.url).searchParams;
    const id = query.get('id');
    const category = query.get('category');
    const offset = Number(query.get('offset') ?? 0);
    try {
      if (id && /^[a-z0-9][a-z0-9-]{0,79}$/.test(id)) {
        const artwork = await artworkDetail(env, ctx, id);
        return artwork ? json({ artwork }, 200, publicCache) : json({ error: 'Artwork not found.' }, 404);
      }
      if (!['originals', 'prints'].includes(category) || !Number.isSafeInteger(offset) || offset < 0 || offset > 10000) {
        return json({ error: 'Invalid gallery request.' }, 400);
      }
      return json(await galleryPage(env, ctx, category, offset), 200, publicCache);
    } catch {
      return json({ error: 'The gallery is temporarily unavailable.' }, 503);
    }
  },
};
