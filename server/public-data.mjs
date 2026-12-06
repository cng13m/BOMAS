// Public data shown to visitors, loaded from Neon and kept in the KV copy (server/cache.mjs).
import { database } from './services.mjs';
import { cached, refresh } from './cache.mjs';

export const pageSize = 24;

// Images get the listing revision in their URL, so they can be cached for a year
// and a re-upload is picked up straight away under a new address.
function publicArtwork({ revision, ...artwork }) {
  const proxy = `/api/artwork-image?id=${artwork.id}`;
  return artwork.image === proxy ? { ...artwork, image: `${proxy}&v=${revision}` } : artwork;
}

export function publicContent(row) {
  const images = Object.fromEntries(Object.entries(row?.images ?? {}).map(([name, key]) =>
    [name, '/api/site-image?' + new URLSearchParams({ name, version: key.split('/').at(-1) })]));
  return { revision: row?.revision ?? 0, content: row?.content ?? {}, images };
}

const load = {
  async site() {
    const [row] = await database()`SELECT revision, content, images FROM bomas_site_content WHERE id`;
    return publicContent(row);
  },
  async gallery(category, offset = 0) {
    const rows = await database()`
      SELECT id, title, image_url AS image, price, currency, availability, revision
      FROM bomas_artworks WHERE published AND category = ${category}
      ORDER BY created_at DESC, id DESC LIMIT ${pageSize + 1} OFFSET ${offset}
    `;
    return { artworks: rows.slice(0, pageSize).map(publicArtwork), hasMore: rows.length > pageSize };
  },
  async journal() {
    const rows = await database()`
      SELECT id, category, title, image_url AS image, price, currency, availability, year, revision,
             count(*) OVER () AS total
      FROM bomas_artworks WHERE published
      ORDER BY created_at DESC, id DESC LIMIT ${journalSize}
    `;
    return rows.map(({ total, ...artwork }, index) => ({ ...publicArtwork(artwork), entry: Number(total) - index }));
  },
  async artwork(id) {
    const [row] = await database()`
      SELECT id, category, title, image_url AS image, seller_description AS description, price, currency,
             dimensions, medium, surface, framing, year, signature, edition, availability, shipping, returns, revision
      FROM bomas_artworks WHERE published AND id = ${id}
    `;
    return row ? publicArtwork(row) : null;
  },
  async image(id) {
    const [row] = await database()`SELECT storage_key, published, revision FROM bomas_artworks WHERE id = ${id}`;
    return row ?? null;
  },
};

// The home page journal shows the newest works across both categories.
const journalSize = 12;
export const journal = (env, ctx) => cached(env, ctx, 'journal', load.journal);
export const siteContent = (env, ctx) => cached(env, ctx, 'site', load.site);
// Only the first page of each gallery is kept in KV; "Load more" pages come from the database.
export const galleryPage = (env, ctx, category, offset = 0) =>
  offset ? load.gallery(category, offset) : cached(env, ctx, 'gallery:' + category, () => load.gallery(category));
export const artworkDetail = (env, ctx, id) => cached(env, ctx, 'artwork:' + id, () => load.artwork(id));
export const imageRecord = (env, ctx, id) => cached(env, ctx, 'image:' + id, () => load.image(id));

// Called after the studio saves, so visitors see changes immediately.
export async function refreshAfterSave(env, { site = false, artworkId } = {}) {
  const jobs = [refresh(env, 'gallery:originals', () => load.gallery('originals')),
    refresh(env, 'gallery:prints', () => load.gallery('prints')), refresh(env, 'journal', load.journal)];
  if (site) jobs.push(refresh(env, 'site', load.site));
  if (artworkId) jobs.push(refresh(env, 'artwork:' + artworkId, () => load.artwork(artworkId)),
    refresh(env, 'image:' + artworkId, () => load.image(artworkId)));
  await Promise.all(jobs);
}
