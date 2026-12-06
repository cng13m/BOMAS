import { GetObjectCommand } from '../server/s3.mjs';
import { getAdmin } from '../server/admin-auth.mjs';
import { artworkBucket, artworkStorage, json } from '../server/services.mjs';
import { imageRecord } from '../server/public-data.mjs';

const year = 'public, max-age=31536000, immutable';

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
    const url = new URL(request.url);
    const id = url.searchParams.get('id') ?? '';
    if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)) return json({ error: 'Artwork not found.' }, 404);
    // Edge cache (works on a custom domain; a no-op on workers.dev, where the browser cache still applies).
    const edge = typeof caches === 'undefined' ? null : caches.default;
    const hit = await edge?.match(request).catch(() => null);
    if (hit) return hit;
    try {
      const row = await imageRecord(env, ctx, id);
      if (!row?.storage_key || (!row.published && !(await getAdmin(request)))) {
        return json({ error: 'Artwork not found.' }, 404);
      }
      const current = url.searchParams.get('v') === String(row.revision);
      const tag = `"${row.revision}"`;
      const headers = {
        // Versioned URLs never change, so they are cached for a year. Old unversioned links revalidate.
        'Cache-Control': !row.published ? 'private, no-store' : current ? year : 'public, max-age=60, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
        ETag: tag,
      };
      if (row.published && request.headers.get('if-none-match') === tag) return new Response(null, { status: 304, headers });
      const object = await artworkStorage().send(new GetObjectCommand({ Bucket: artworkBucket, Key: row.storage_key }));
      const response = new Response(object.Body, { headers: { ...headers, 'Content-Type': 'image/webp' } });
      if (row.published && current && edge) ctx?.waitUntil(edge.put(request, response.clone()).catch(() => null));
      return response;
    } catch (error) {
      console.error('artwork-image:', error?.message);
      return json({ error: 'The artwork image is temporarily unavailable.' }, 503);
    }
  },
};
