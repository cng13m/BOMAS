import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, PutObjectCommand } from '../server/s3.mjs';
import { getAdmin } from '../server/admin-auth.mjs';
import { artworkBucket, artworkStorage, database, json, sameOrigin } from '../server/services.mjs';
import { maxSiteImageBytes, siteFields } from '../dist/site-fields.js';
import { publicContent, siteContent } from '../server/public-data.mjs';

async function parseChanges(request) {
  const form = await request.formData();
  const revision = Number(form.get('revision'));
  const entries = JSON.parse(form.get('content'));
  const resets = JSON.parse(form.get('resets'));
  if (!Number.isSafeInteger(revision) || revision < 0 || revision >= 2147483647 ||
      !entries || Object.getPrototypeOf(entries) !== Object.prototype || !Array.isArray(resets)) return null;
  const content = {};
  for (const [name, value] of Object.entries(entries)) {
    const field = Object.hasOwn(siteFields, name) && siteFields[name];
    if (!field || field.type === 'image' || typeof value !== 'string' || value.length > field.limit) return null;
    if (value !== field.initial) content[name] = value;
  }
  const files = [];
  for (const [name, field] of Object.entries(siteFields)) {
    if (field.type !== 'image' || !form.has(name)) continue;
    const file = form.get(name);
    if (!(file instanceof File) || file.type !== 'image/webp' || file.size < 16 || file.size > maxSiteImageBytes) return null;
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP' ||
        !['VP8 ', 'VP8L', 'VP8X'].includes(bytes.toString('ascii', 12, 16)) ||
        bytes.readUInt32LE(4) !== bytes.length - 8) return null;
    files.push({ name, bytes, key: `website/${name}/${randomUUID()}.webp` });
  }
  if (resets.some(name => !Object.hasOwn(siteFields, name) || siteFields[name].type !== 'image')) return null;
  return { revision, content, resets, files };
}

export default {
  async fetch(request, env, ctx) {
    try {
      const sql = database();
      if (request.method === 'GET') {
        return json(await siteContent(env, ctx), 200, { 'Cache-Control': 'public, max-age=30, s-maxage=30' });
      }
      if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
      if (!sameOrigin(request) || !(await getAdmin(request))) return json({ error: 'Sign in to edit the website.' }, 401);
      if (!request.headers.get('content-type')?.startsWith('multipart/form-data') ||
          Number(request.headers.get('content-length')) > 3 * 1024 * 1024) {
        return json({ error: 'The website upload is too large.' }, 413);
      }
      const changes = await parseChanges(request).catch(() => null);
      if (!changes) return json({ error: 'Check the text and images before publishing.' }, 400);
      const { revision, content, resets, files } = changes;
      const [current] = await sql`SELECT revision, images FROM bomas_site_content WHERE id`;
      const conflict = () => json({ error: 'The website was changed in another tab. Reload the editor before publishing.' }, 409);
      if (revision !== (current?.revision ?? 0)) return conflict();
      const oldImages = current?.images ?? {};
      const images = { ...oldImages };
      for (const name of resets) delete images[name];
      const storage = files.length || resets.length ? artworkStorage() : null;
      const uploaded = [];
      const discard = keys => Promise.all(keys.map(Key => storage.send(new DeleteObjectCommand({ Bucket: artworkBucket, Key })).catch(() => null)));
      try {
        try {
          for (const { name, bytes, key } of files) {
            await storage.send(new PutObjectCommand({ Bucket: artworkBucket, Key: key, Body: bytes, ContentType: 'image/webp' }));
            uploaded.push(key);
            images[name] = key;
          }
        } catch (error) {
          await discard(uploaded);
          throw error;
        }
        const rows = await sql`
          INSERT INTO bomas_site_content (id, revision, content, images)
          VALUES (true, 1, ${JSON.stringify(content)}::jsonb, ${JSON.stringify(images)}::jsonb)
          ON CONFLICT (id) DO UPDATE SET revision = bomas_site_content.revision + 1,
            content = EXCLUDED.content, images = EXCLUDED.images
          WHERE bomas_site_content.revision = ${revision}
          RETURNING revision, content, images
        `;
        if (!rows.length) {
          await discard(uploaded);
          return conflict();
        }
        await discard(Object.entries(oldImages).filter(([name, key]) => images[name] !== key).map(([, key]) => key));
        return json(publicContent(rows[0]));
      } finally {
        storage?.destroy();
      }
    } catch {
      return json({ error: 'Website changes could not be saved. Try again.' }, 503);
    }
  },
};
