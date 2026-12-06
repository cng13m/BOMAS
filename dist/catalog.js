const gallery = document.querySelector('[data-live-gallery]');
const detail = document.querySelector('#live-artwork');
// Data the Worker already wrote into the page, so the first view needs no extra request.
const embedded = (() => {
  try { return JSON.parse(document.getElementById('bomas-data')?.textContent ?? 'null') ?? {}; } catch { return {}; }
})();

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
}

async function catalog(params) {
  const response = await fetch('/api/artworks?' + new URLSearchParams(params));
  if (!response.ok) throw new Error(response.status === 404 ? 'This artwork is no longer available.' : 'The gallery is temporarily unavailable.');
  return response.json();
}

function price(artwork) {
  return artwork.price == null ? 'Price on request' :
    new Intl.NumberFormat('en', { style: 'currency', currency: artwork.currency ?? 'EUR' }).format(artwork.price);
}

function imageUrl(artwork) {
  const proxy = `/api/artwork-image?id=${artwork.id}`;
  if (artwork.image === proxy || artwork.image?.startsWith(proxy + '&v=')) return artwork.image;
  try {
    const url = new URL(artwork.image);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function artworkImage(artwork) {
  const image = node('img');
  const url = imageUrl(artwork);
  if (url) image.src = url;
  image.alt = artwork.title;
  image.decoding = 'async';
  return image;
}

function tile(artwork) {
  const link = node('a', 'artwork-tile');
  link.href = '/artwork.html?' + new URLSearchParams({ id: artwork.id });
  const frame = node('div', 'product-image');
  const image = artworkImage(artwork);
  image.loading = 'lazy';
  frame.append(image);
  if (artwork.availability === 'Sold' || artwork.availability === 'Reserved') {
    frame.append(node('span', 'product-badge', artwork.availability));
  }
  const caption = node('div', 'product-caption');
  const copy = node('div');
  copy.append(node('h2', null, artwork.title), node('p', null, price(artwork)));
  caption.append(copy);
  link.append(frame, caption);
  return link;
}

if (gallery) {
  const list = gallery.querySelector('.artwork-gallery');
  const controls = gallery.querySelector('.catalog-controls');
  const more = controls.querySelector('button');
  const status = controls.querySelector('p');
  const originals = gallery.dataset.liveGallery === 'originals';
  let offset = 0;
  async function load() {
    more.disabled = true;
    status.textContent = originals && !offset ? 'Loading paintings…' : '';
    try {
      const result = await catalog({ category: gallery.dataset.liveGallery, offset });
      if (!result.artworks.length) {
        controls.hidden = !(originals && !offset);
        more.hidden = true;
        if (!controls.hidden) status.textContent = 'No original paintings are listed yet.';
        return;
      }
      if (!offset) list.replaceChildren();
      list.append(...result.artworks.map(tile));
      offset += result.artworks.length;
      status.textContent = '';
      more.textContent = 'Load more works';
      more.hidden = !result.hasMore;
      controls.hidden = !result.hasMore;
    } catch (error) {
      if (originals || offset) {
        controls.hidden = false;
        status.textContent = error.message;
        more.textContent = 'Try again';
        more.hidden = false;
      }
    } finally {
      more.disabled = false;
    }
  }
  more.addEventListener('click', load);
  if (embedded.gallery?.category === gallery.dataset.liveGallery) offset = embedded.gallery.offset;
  else load();
}

function showArtwork(artwork) {
  document.title = artwork.title + ' — BOMAS Atelier';
  const original = artwork.category === 'originals';
  const back = node('a', 'listing-back', original ? '← Original Paintings' : '← Art Prints');
  back.href = original ? '/original-paintings.html' : '/art-prints.html';
  const product = node('article', 'listing-product');
  const photo = node('div', 'listing-image');
  const fullSize = node('a');
  fullSize.href = imageUrl(artwork) ?? '#';
  fullSize.target = '_blank';
  fullSize.rel = 'noopener';
  fullSize.append(artworkImage(artwork));
  photo.append(fullSize, node('p', null, 'View artwork image ↗'));
  const summary = node('div', 'listing-summary');
  summary.append(node('span', 'section-label', original ? 'FROM THE JOURNAL · ORIGINAL' : 'FROM THE JOURNAL · ART PRINT'),
    node('h1', null, artwork.title), node('p', 'listing-price', price(artwork)));
  if (artwork.availability) summary.append(node('p', 'listing-status', artwork.availability));
  if (artwork.description) {
    const description = node('section', 'listing-description');
    description.append(node('h2', null, 'Behind this page'), node('p', null, artwork.description));
    summary.append(description);
  }
  const facts = [['Dimensions', 'dimensions'], ['Medium', 'medium'], ['Surface / paper', 'surface'],
    ['Framing', 'framing'], ['Year', 'year'], ['Signature', 'signature'], ['Edition', 'edition']];
  const entries = node('dl');
  for (const [label, field] of facts) {
    if (!artwork[field]) continue;
    const entry = node('div');
    entry.append(node('dt', null, label), node('dd', null, artwork[field]));
    entries.append(entry);
  }
  if (entries.childElementCount) {
    const information = node('section', 'listing-information');
    information.append(node('h2', null, 'Artwork details'), entries);
    summary.append(information);
  }
  for (const [label, field] of [['Delivery & packaging', 'shipping'], ['Returns & care', 'returns']]) {
    if (!artwork[field]) continue;
    const section = node('details', 'listing-accordion');
    section.append(node('summary', null, label), node('p', null, artwork[field]));
    summary.append(section);
  }
  product.append(photo, summary);
  detail.replaceChildren(back, product);
}

if (detail) {
  const id = new URLSearchParams(location.search).get('id');
  if (id && 'artwork' in embedded) {
    if (embedded.artwork) showArtwork(embedded.artwork);
    else detail.querySelector('p').textContent = 'This artwork is no longer available.';
  } else if (id) catalog({ id }).then(({ artwork }) => showArtwork(artwork)).catch(error => {
    detail.querySelector('p').textContent = error.message;
  });
  else detail.querySelector('p').textContent = 'Choose an artwork from the collection.';
}
