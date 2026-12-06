// Read-through copy of public data in Workers KV, so visitors are served without waking the database.
// Entries are refreshed right after every studio save (see worker/index.mjs) and, as a safety net,
// in the background once they are older than `fresh`. Without a KV binding (plain local dev) it loads directly.
const fresh = 15 * 60 * 1000;

export async function cached(env, ctx, key, load) {
  const kv = env?.BOMAS_CACHE;
  if (!kv) return load();
  const entry = await kv.get(key, 'json').catch(() => null);
  if (entry && 'data' in entry) {
    if (Date.now() - entry.storedAt > fresh) ctx?.waitUntil(store(kv, key, load).catch(() => null));
    return entry.data;
  }
  return store(kv, key, load);
}

export async function refresh(env, key, load) {
  if (env?.BOMAS_CACHE) await store(env.BOMAS_CACHE, key, load);
}

async function store(kv, key, load) {
  const data = await load();
  await kv.put(key, JSON.stringify({ storedAt: Date.now(), data }));
  return data;
}
