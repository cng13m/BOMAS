export const sections = [
  { title: 'Hero', fields: [
    ['heroImage', 'Hero painting 1', 'image', '/assets/botanical-study.png'],
    ['heroAlt', 'Hero painting 1 description', 'text', 'Painting by BOMAS', 180],
    ['heroImage2', 'Hero painting 2', 'image', '/assets/botanical-study.png'],
    ['heroAlt2', 'Hero painting 2 description', 'text', 'Painting by BOMAS', 180],
    ['heroImage3', 'Hero painting 3', 'image', '/assets/botanical-study.png'],
    ['heroAlt3', 'Hero painting 3 description', 'text', 'Painting by BOMAS', 180],
  ] },
  { title: 'Collection', fields: [
    ['collectionHeading', 'Homepage collection headline', 'text', 'Own a piece of the story.', 65],
    ['originalsImage', 'Original Paintings cover', 'image', '/assets/botanical-study.png'],
    ['originalsAlt', 'Original Paintings cover description', 'text', 'Botanical Study, illustrative painting concept', 180],
    ['originalsTitle', 'Original Paintings title', 'text', 'Original Paintings', 42],
    ['printsImage', 'Art Prints cover', 'image', '/assets/botanical-study.png'],
    ['printsAlt', 'Art Prints cover description', 'text', 'Art print concept displayed on warm white paper', 180],
    ['printsTitle', 'Art Prints title', 'text', 'Art Prints', 42],
  ] },
  { title: 'Navigation and page details', fields: [
    ['collectionTitle', 'Collection page and navigation label', 'text', 'The collection', 42],
    ['statementCopy', 'Closing headline', 'textarea', 'No words.\nJust pages\nof feeling.', 120],
    ['statementLink', 'Closing button label', 'textarea', 'OWN A\nPAGE', 45],
    ['backToTop', 'Back to top label', 'text', 'BACK TO TOP', 36],
    ['homeTitle', 'Homepage browser title', 'text', 'BOMAS — A journal in paint', 85],
    ['homeDescription', 'Homepage search description', 'textarea', 'The painted journal of BOMAS. Original paintings and art prints, each one a page from a life in colour.', 200],
  ] },
];

export const siteFields = Object.fromEntries(sections.flatMap(section => section.fields).map(
  ([key, label, type, initial, limit]) => [key, { label, type, initial, limit }],
));
// Hero paintings 2 and 3 show these uploaded covers until their own images are chosen.
export const imageFallbacks = { heroImage2: 'originalsImage', heroImage3: 'printsImage' };
export const maxSiteImageBytes = 850 * 1024;
