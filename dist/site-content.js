const textTargets = {
  heroLine1: '.hero-heading h1 > span:first-child',
  heroLine2: '.hero-heading h1 > span:nth-child(2)',
  heroEyebrow: '.hero-note .small',
  heroIntro: '.hero-note p',
  heroTag: '.hero-art .art-tag',
  heroScroll: '.hero-foot .scroll-link',
  heroFooter: '.hero-foot p',
  heroEdition: '.hero-foot .edition',
  journalLabel: '.journal-top .section-label',
  journalHeading: '.journal-top h2',
  journalIntro: '.journal-top > p',
  collectionLabel: '.collection-top .section-label',
  collectionHeading: '.collection-top h2',
  collectionIntro: '.collection-top > p',
  originalsLabel: '#originals .work-caption div > span',
  originalsTitle: '#originals h3, header a[href="original-paintings.html"]:not(.brand), .menu a[href="original-paintings.html"], .categories a[href="original-paintings.html"], .footer-links a[href="original-paintings.html"]',
  originalsCopy: '#originals > p',
  printsLabel: '#prints .work-caption div > span',
  printsTitle: '#prints h3, .menu a[href="art-prints.html"], .categories a[href="art-prints.html"], .footer-links a[href="art-prints.html"]',
  printsCopy: '#prints > p',
  printCaption: '#prints .paper > span',
  collectionNote: '.concept-note',
  collectionTitle: 'header nav a[href="collection.html"], .menu a[href="collection.html"]',
  menuNote: '.menu > p',
  statementLabel: '.statement .section-label',
  statementCopy: '.statement h2',
  statementLink: '.statement .round-link',
  footerNote: '.footer-bottom > span:first-child',
  backToTop: '.footer-bottom > a',
};

const imageTargets = {
  heroImage: ['.hero-art img', 'heroAlt'],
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
      if (typeof content[alt] === 'string') image.alt = content[alt];
      if (typeof images[key] === 'string' && images[key].startsWith('/api/site-image?')) {
        image.removeAttribute('srcset');
        image.removeAttribute('sizes');
        image.src = images[key];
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
