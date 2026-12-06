// BOMAS on Cloudflare Workers: static files from dist/, the API from api/, and HTML pages
// with the studio's covers, gallery and artwork details written in before they are sent.
import artworkImage from '../api/artwork-image.mjs';
import artworks from '../api/artworks.mjs';
import siteContentApi from '../api/site-content.mjs';
import siteImage from '../api/site-image.mjs';
import studioAuth from '../api/studio-auth.mjs';
import studioListings from '../api/studio-listings.mjs';
import { json } from '../server/services.mjs';
import { refreshAfterSave } from '../server/public-data.mjs';
import { renderPage } from './render.mjs';

const api = {
  'artwork-image': artworkImage,
  artworks,
  'site-content': siteContentApi,
  'site-image': siteImage,
  'studio-auth': studioAuth,
  'studio-listings': studioListings,
};

const studioHeaders = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
};

function withHeaders(response, headers) {
  const copy = new Response(response.body, response);
  for (const [name, value] of Object.entries(headers)) copy.headers.set(name, value);
  return copy;
}

async function handleApi(request, env, ctx, name) {
  const handler = Object.hasOwn(api, name) ? api[name] : null;
  if (!handler) return json({ error: 'Not found.' }, 404);
  const response = await handler.fetch(request, env, ctx);
  // A successful studio save refreshes the visitor copy straight away.
  if (request.method === 'POST' && response.ok && (name === 'site-content' || name === 'studio-listings')) {
    const body = name === 'studio-listings' ? await response.clone().json().catch(() => ({})) : {};
    ctx.waitUntil(refreshAfterSave(env, { site: name === 'site-content', artworkId: body.id }).catch(() => null));
  }
  return response;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return handleApi(request, env, ctx, url.pathname.slice(5).replace(/\/$/, ''));

    const response = await env.ASSETS.fetch(request);
    if (url.pathname === '/studio' || url.pathname.startsWith('/studio/')) return withHeaders(response, studioHeaders);
    if (response.status !== 200 || !response.headers.get('content-type')?.includes('text/html')) return response;
    try {
      return await renderPage(response, url, env, ctx);
    } catch {
      return response; // The page still works: site-content.js and catalog.js load the data in the browser.
    }
  },
};
