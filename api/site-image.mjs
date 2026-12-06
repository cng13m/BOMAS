import { GetObjectCommand } from '../server/s3.mjs';
import { artworkBucket, artworkStorage, json } from '../server/services.mjs';
import { siteContent } from '../server/public-data.mjs';
import { siteFields } from '../dist/site-fields.js';

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
    const { searchParams } = new URL(request.url);
    const name = searchParams.get('name');
    const version = searchParams.get('version') ?? '';
    if (!Object.hasOwn(siteFields, name) || siteFields[name].type !== 'image') return json({ error: 'Image not found.' }, 404);
    const edge = typeof caches === 'undefined' ? null : caches.default;
    const hit = await edge?.match(request).catch(() => null);
    if (hit) return hit;
    try {
      // Only the image currently chosen in the studio is served; its file name is the version.
      const { images } = await siteContent(env, ctx);
      if (images[name] !== '/api/site-image?' + new URLSearchParams({ name, version })) return json({ error: 'Image not found.' }, 404);
      const image = await artworkStorage().send(new GetObjectCommand({ Bucket: artworkBucket, Key: `website/${name}/${version}` }));
      const response = new Response(image.Body, { headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      } });
      if (edge) ctx?.waitUntil(edge.put(request, response.clone()).catch(() => null));
      return response;
    } catch (error) {
      console.error('site-image:', error?.message);
      return json({ error: 'Image temporarily unavailable.' }, 503);
    }
  },
};
