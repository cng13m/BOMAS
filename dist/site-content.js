import { imageFallbacks } from '/site-fields.js';

const textTargets = {
  collectionHeading: '.collection-top h2',
  originalsTitle: '#originals h3, header a[href="original-paintings.html"]:not(.brand), .menu a[href="original-paintings.html"], .categories a[href="original-paintings.html"], .footer-links a[href="original-paintings.html"]',
  printsTitle: '#prints h3, .menu a[href="art-prints.html"], .categories a[href="art-prints.html"], .footer-links a[href="art-prints.html"]',
  collectionTitle: 'header nav a[href="collection.html"], .menu a[href="collection.html"]',
  statementCopy: '.statement h2',
  statementLink: '.statement .round-link',
  backToTop: '.footer-bottom > a',
};

const imageTargets = {
  heroImage: ['[data-hero-slide="1"] img', 'heroAlt'],
  heroImage2: ['[data-hero-slide="2"] img', 'heroAlt2'],
  heroImage3: ['[data-hero-slide="3"] img', 'heroAlt3'],
  originalsImage: ['#originals .work-image img', 'originalsAlt'],
  printsImage: ['#prints .work-image img', 'printsAlt'],
};

function replaceCopy(element, value, preserve) {
  const before = preserve.filter(child => child.matches('.down'));
  const after = preserve.filter(child => !child.matches('.down'));
  const lines = value.split('\n');
  const copy = [];
  for (const line of lines) {
    if (copy.length) copy.push(document.createElement('br'));
    copy.push(document.createTextNode(line));
  }
  element.replaceChildren(...before, ...copy, ...after);
}

function setLabel(element, value) {
  const link = element.matches('a');
  const preserved = [...element.children].filter(child =>
    child.matches('svg, .period, .down, [aria-hidden="true"]') || (link && child.matches('span')));
  replaceCopy(element, value, preserved);
}

function updateWebsite({ content = {}, images = {} }) {
  for (const [key, selector] of Object.entries(textTargets)) {
    if (typeof content[key] !== 'string') continue;
    document.querySelectorAll(selector).forEach(element => setLabel(element, content[key]));
  }
  const categoryHeading = document.querySelector('[data-live-gallery]')?.dataset.liveGallery;
  const pageTitleKey = categoryHeading === 'originals' ? 'originalsTitle' : categoryHeading === 'prints' ? 'printsTitle'
    : location.pathname.endsWith('/collection.html') ? 'collectionTitle' : null;
  if (pageTitleKey && content[pageTitleKey]) {
    const heading = document.querySelector('.page-intro h1');
    if (heading) heading.textContent = content[pageTitleKey];
    document.title = content[pageTitleKey] + ' — BOMAS Atelier';
  }
  for (const [key, [selector, alt]] of Object.entries(imageTargets)) {
    document.querySelectorAll(selector).forEach(image => {
      // Hidden slider copies keep an empty alt; only the readable copy is described.
      if (typeof content[alt] === 'string' && image.alt) image.alt = content[alt];
      const src = images[key] ?? images[imageFallbacks[key]];
      if (typeof src === 'string' && src.startsWith('/api/site-image?')) {
        image.removeAttribute('srcset');
        image.removeAttribute('sizes');
        if (image.getAttribute('src') !== src) image.src = src;
        image.closest('.work-image')?.querySelector('.sample')?.remove();
      }
    });
  }
  if (document.querySelector('.hero')) {
    if (content.homeTitle) document.title = content.homeTitle;
    if (typeof content.homeDescription === 'string') {
      document.querySelector('meta[name="description"]')?.setAttribute('content', content.homeDescription);
    }
  }
}

// The Worker embeds the content in the page; fetch it only when it is missing.
const embedded = (() => {
  try { return JSON.parse(document.getElementById('bomas-data')?.textContent ?? 'null')?.site; } catch { return null; }
})();
if (embedded) updateWebsite(embedded);
else fetch('/api/site-content', { signal: AbortSignal.timeout(10000) })
  .then(response => response.ok ? response.json() : null)
  .then(settings => { if (settings) updateWebsite(settings); })
  .catch(() => {});
