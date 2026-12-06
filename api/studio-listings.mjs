import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, PutObjectCommand } from '../server/s3.mjs';
import { getAdmin } from '../server/admin-auth.mjs';
import { artworkBucket, artworkStorage, database, json, sameOrigin } from '../server/services.mjs';

const maxImage = 3 * 1024 * 1024;
const listingId = /^art-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const publicImage = id => `/api/artwork-image?id=${id}`;

function listingData(form) {
  const value = name => String(form.get(name) ?? '').trim();
  const title = value('title');
  const category = value('category');
  const price = value('price');
  const availability = value('availability');
  if (!title || title.length > 120 || !['originals', 'prints'].includes(category)) return null;
  if (price && !/^\d{1,8}(\.\d{1,2})?$/.test(price)) return null;
  if (!['Available', 'Reserved', 'Sold'].includes(availability)) return null;
  const details = Object.fromEntries(['description', 'medium', 'dimensions', 'year'].map(key => [key, value(key) || null]));
  if (details.description?.length > 4000 || details.medium?.length > 120 || details.dimensions?.length > 120 ||
    (details.year && !/^\d{4}$/.test(details.year))) return null;
  return { title, category, price: price || null, availability, ...details, published: value('published') === 'true' };
}

async function webp(file) {
  if (!(file instanceof File) || file.type !== 'image/webp' || file.size < 16 || file.size > maxImage) return null;
  const bytes = Buffer.from(await file.arrayBuffer());
  return bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP' &&
    ['VP8 ', 'VP8L', 'VP8X'].includes(bytes.toString('ascii', 12, 16)) &&
    bytes.readUInt32LE(4) === bytes.length - 8 ? bytes : null;
}

export default {
  async fetch(request) {
    try {
      if (!['GET', 'POST'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
      if (request.method === 'POST' && !sameOrigin(request)) return json({ error: 'Open the studio directly.' }, 403);
      if (!(await getAdmin(request))) return json({ error: 'Sign in to manage listings.' }, 401);

      const sql = database();
      if (request.method === 'GET') {
        const offset = Number(new URL(request.url).searchParams.get('offset') ?? 0);
        if (!Number.isSafeInteger(offset) || offset < 0 || offset > 10000) return json({ error: 'Invalid page.' }, 400);
        const rows = await sql`
          SELECT id, category, title, image_url AS image, seller_description AS description, price,
                 dimensions, medium, year, availability, published, revision
          FROM bomas_artworks
          ORDER BY created_at DESC, id DESC LIMIT 41 OFFSET ${offset}
        `;
        return json({ listings: rows.slice(0, 40), hasMore: rows.length > 40 });
      }

      if (!request.headers.get('content-type')?.startsWith('multipart/form-data') ||
          Number(request.headers.get('content-length')) > maxImage + 65536) {
        return json({ error: 'Use a WebP artwork image up to 3 MB.' }, 413);
      }
      const form = await request.formData().catch(() => null);
      const id = form?.get('id');
      const revision = Number(form?.get('revision') ?? 0);
      const data = form && listingData(form);
      const validId = typeof id === 'string' && (revision ? /^[a-z0-9][a-z0-9-]{0,79}$/.test(id) : listingId.test(id));
      if (!data || !validId || !Number.isInteger(revision) || revision < 0 || revision > 2147483646) {
        return json({ error: 'Check the title, category, price and artwork details.' }, 400);
      }
      const [current] = await sql`SELECT storage_key, revision FROM bomas_artworks WHERE id = ${id}`;
      if (current && revision === 0) return json({ id, alreadySaved: true });
      if (revision !== 0 && current?.revision !== revision) {
        return json({ error: 'This listing changed. Reopen it before saving again.' }, 409);
      }

      const image = form.get('image');
      const bytes = image ? await webp(image) : null;
      if ((!current || image) && !bytes) return json({ error: 'Choose a valid artwork image up to 3 MB.' }, 400);
      const key = bytes ? `artwork/${id}/${randomUUID()}.webp` : null;
      const storage = key ? artworkStorage() : null;
      try {
        if (key) {
          await storage.send(new PutObjectCommand({ Bucket: artworkBucket, Key: key, Body: bytes, ContentType: 'image/webp' }));
        }
        const saved = revision === 0
          ? await sql`
            INSERT INTO bomas_artworks
              (id, category, title, image_url, storage_key, seller_description, price, dimensions, medium, year, availability, published)
            VALUES (${id}, ${data.category}, ${data.title}, ${publicImage(id)}, ${key}, ${data.description},
                    ${data.price}, ${data.dimensions}, ${data.medium}, ${data.year}, ${data.availability}, ${data.published})
            ON CONFLICT (id) DO NOTHING RETURNING id
          `
          : await sql`
            UPDATE bomas_artworks
            SET category = ${data.category}, title = ${data.title},
                image_url = CASE WHEN ${key}::text IS NULL THEN image_url ELSE ${publicImage(id)} END,
                storage_key = coalesce(${key}, storage_key), seller_description = ${data.description}, price = ${data.price},
                dimensions = ${data.dimensions}, medium = ${data.medium}, year = ${data.year},
                availability = ${data.availability}, published = ${data.published}, revision = revision + 1
            WHERE id = ${id} AND revision = ${revision} RETURNING id
          `;
        const unused = saved.length ? (key && current?.storage_key) : key;
        if (unused) {
          await storage.send(new DeleteObjectCommand({ Bucket: artworkBucket, Key: unused })).catch(() => null);
        }
        if (!saved.length && revision > 0) return json({ error: 'This listing changed. Reopen it and try again.' }, 409);
        return json({ id }, revision ? 200 : 201);
      } finally {
        storage?.destroy();
      }
    } catch {
      return json({ error: 'The studio could not finish that request. Try again.' }, 503);
    }
  },
};
