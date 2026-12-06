// Writes the studio's data into each page before it is sent, so visitors never see the placeholder
// concept images or a "Loading…" gallery. The same data is embedded as JSON for site-content.js and catalog.js.
import { artworkDetail, galleryPage, siteContent } from '../server/public-data.mjs';
import { imageFallbacks } from '../dist/site-fields.js';

const escape = value => String(value ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const embed = data => JSON.stringify(data).replace(/</g, '\\u003c');

const coverImages = {
  heroImage: ['[data-hero-slide="1"] img', 'heroAlt', null],
  heroImage2: ['[data-hero-slide="2"] img', 'heroAlt2', null],
  heroImage3: ['[data-hero-slide="3"] img', 'heroAlt3', null],
  originalsImage: ['#originals .work-image img', 'originalsAlt', '#originals .work-image .sample'],
  printsImage: ['#prints .work-image img', 'printsAlt', '#prints .work-image .sample'],
};

function price(artwork) {
  return artwork.price == null ? 'Price on request' :
    new Intl.NumberFormat('en', { style: 'currency', currency: artwork.currency ?? 'EUR' }).format(artwork.price);
}

// Same markup as tile() in dist/catalog.js.
function tile(artwork) {
  const badge = artwork.availability === 'Sold' || artwork.availability === 'Reserved'
    ? `<span class="product-badge">${escape(artwork.availability)}</span>` : '';
  return `<a class="artwork-tile" href="/artwork.html?id=${encodeURIComponent(artwork.id)}"><div class="product-image">` +
    `<img src="${escape(artwork.image)}" alt="${escape(artwork.title)}" loading="lazy" decoding="async">${badge}</div>` +
    `<div class="product-caption"><div><h2>${escape(artwork.title)}</h2><p>${escape(price(artwork))}</p></div></div></a>`;
}

export async function renderPage(response, url, env, ctx) {
  const page = url.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/index';
  const category = { '/original-paintings': 'originals', '/art-prints': 'prints' }[page] ?? null;
  const id = page === '/artwork' ? url.searchParams.get('id') ?? '' : null;
  const validId = id && /^[a-z0-9][a-z0-9-]{0,79}$/.test(id);
  const [site, gallery, artwork] = await Promise.all([
    siteContent(env, ctx),
    category ? galleryPage(env, ctx, category) : null,
    validId ? artworkDetail(env, ctx, id) : null,
  ]);

  const data = { site };
  if (category) data.gallery = { category, offset: gallery.artworks.length, hasMore: gallery.hasMore };
  if (page === '/artwork') data.artwork = artwork;

  let rewriter = new HTMLRewriter().on('head', {
    element(head) { head.append(`<script id="bomas-data" type="application/json">${embed(data)}</script>`, { html: true }); },
  });

  for (const [key, [selector, altKey, sample]] of Object.entries(coverImages)) {
    const src = site.images?.[key] ?? site.images?.[imageFallbacks[key]];
    const alt = site.content?.[altKey];
    if (src || typeof alt === 'string') rewriter = rewriter.on(selector, {
      element(image) {
        if (typeof alt === 'string') image.setAttribute('alt', alt);
        if (!src) return;
        image.setAttribute('src', src);
        for (const name of ['srcset', 'sizes', 'width', 'height']) image.removeAttribute(name);
      },
    });
    if (src && sample) rewriter = rewriter.on(sample, { element(label) { label.remove(); } });
  }

  if (category) {
    const empty = !gallery.artworks.length;
    const status = empty && category === 'originals' ? 'No original paintings are listed yet.' : '';
    const showControls = empty ? category === 'originals' : gallery.hasMore;
    rewriter = rewriter
      .on('[data-live-gallery] .artwork-gallery', {
        element(list) { list.setInnerContent(gallery.artworks.map(tile).join(''), { html: true }); },
      })
      .on('[data-live-gallery] .catalog-controls', {
        element(controls) {
          if (showControls) controls.removeAttribute('hidden'); else controls.setAttribute('hidden', '');
          controls.setInnerContent(`<p role="status">${escape(status)}</p>` +
            `<button class="text-link" type="button"${gallery.hasMore ? '' : ' hidden'}>Load more works</button>`, { html: true });
        },
      });
  }

  if (artwork) rewriter = rewriter.on('title', { element(title) { title.setInnerContent(`${artwork.title} — BOMAS Atelier`); } });

  const headers = new Headers(response.headers);
  headers.delete('etag');
  headers.delete('content-length');
  headers.set('Cache-Control', 'no-cache');
  return rewriter.transform(new Response(response.body, { status: response.status, headers }));
}
