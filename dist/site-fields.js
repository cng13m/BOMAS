export const sections = [
  { title: 'Hero', fields: [
    ['heroImage', 'Moving hero painting', 'image', '/assets/botanical-study.png'],
    ['heroAlt', 'Hero image description', 'text', 'Concept artwork of cobalt blue shapes and orange flowers in a pale yellow vase', 180],
    ['heroLine1', 'Headline · first line', 'text', 'A life', 18],
    ['heroLine2', 'Headline · second line', 'text', 'in colour', 18],
    ['heroEyebrow', 'Intro label', 'text', 'A JOURNAL IN PAINT', 65],
    ['heroIntro', 'Intro text', 'textarea', 'Every painting here is a page.\nA place, a person, a feeling worth keeping.', 150],
    ['heroTag', 'Caption on painting', 'text', 'OPEN THE JOURNAL', 65],
    ['heroScroll', 'Scroll prompt', 'text', 'TURN THE PAGES', 32],
    ['heroFooter', 'Text below the painting', 'textarea', 'Each painting is a page.\nEach one can find a home.', 150],
    ['heroEdition', 'Edition label', 'text', 'BOMAS / VOL. 01', 36],
  ] },
  { title: 'Journal', fields: [
    ['journalLabel', 'Journal label', 'text', '01 / THE JOURNAL', 55],
    ['journalHeading', 'Journal headline', 'text', 'Page by page.', 65],
    ['journalIntro', 'Journal introduction', 'textarea', 'The newest painting first.\nOpen any page to see it up close.', 200],
  ] },
  { title: 'Collection', fields: [
    ['collectionLabel', 'Section label', 'text', '02 / TAKE A PAGE HOME', 55],
    ['collectionHeading', 'Homepage collection headline', 'text', 'Own a piece of the story.', 65],
    ['collectionIntro', 'Collection introduction', 'textarea', 'Originals, painted once.\nPrints, for every wall.', 200],
    ['originalsImage', 'Original Paintings cover', 'image', '/assets/botanical-study.png'],
    ['originalsAlt', 'Original Paintings cover description', 'text', 'Botanical Study, illustrative painting concept', 180],
    ['originalsLabel', 'Original Paintings label', 'text', '01 / ONE OF A KIND', 55],
    ['originalsTitle', 'Original Paintings title', 'text', 'Original Paintings', 42],
    ['originalsCopy', 'Original Paintings description', 'textarea', 'The pages themselves. One of a kind, never repeated.', 220],
    ['printsImage', 'Art Prints cover', 'image', '/assets/botanical-study.png'],
    ['printsAlt', 'Art Prints cover description', 'text', 'Art print concept displayed on warm white paper', 180],
    ['printsLabel', 'Art Prints label', 'text', '02 / FOR EVERY WALL', 55],
    ['printsTitle', 'Art Prints title', 'text', 'Art Prints', 42],
    ['printsCopy', 'Art Prints description', 'textarea', 'A page from the journal, made to live on your wall.', 220],
    ['printCaption', 'Caption on the print cover', 'text', 'BOTANICAL STUDY / BOMAS ATELIER', 65],
    ['collectionNote', 'Collection note', 'textarea', 'New pages are added as they are painted.', 250],
  ] },
  { title: 'Navigation and page details', fields: [
    ['collectionTitle', 'Collection page and navigation label', 'text', 'The collection', 42],
    ['menuNote', 'Menu note', 'text', 'BOMAS — A JOURNAL IN PAINT.', 90],
    ['statementLabel', 'Closing section label', 'text', 'A JOURNAL WITHOUT WORDS.', 80],
    ['statementCopy', 'Closing headline', 'textarea', 'No words.\nJust pages\nof feeling.', 120],
    ['statementLink', 'Closing button label', 'textarea', 'OWN A\nPAGE', 45],
    ['footerNote', 'Footer tagline', 'text', 'A JOURNAL IN PAINT.', 65],
    ['backToTop', 'Back to top label', 'text', 'BACK TO TOP', 36],
    ['homeTitle', 'Homepage browser title', 'text', 'BOMAS — A journal in paint', 85],
    ['homeDescription', 'Homepage search description', 'textarea', 'The painted journal of BOMAS. Original paintings and art prints, each one a page from a life in colour.', 200],
  ] },
];

export const siteFields = Object.fromEntries(sections.flatMap(section => section.fields).map(
  ([key, label, type, initial, limit]) => [key, { label, type, initial, limit }],
));
export const maxSiteImageBytes = 850 * 1024;
