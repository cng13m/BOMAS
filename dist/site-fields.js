export const sections = [
  { title: 'Hero', fields: [
    ['heroImage', 'Moving hero painting', 'image', '/assets/botanical-study.png'],
    ['heroAlt', 'Hero image description', 'text', 'Concept artwork of cobalt blue shapes and orange flowers in a pale yellow vase', 180],
    ['heroLine1', 'Headline · first line', 'text', 'Art to', 18],
    ['heroLine2', 'Headline · second line', 'text', 'live with', 18],
    ['heroEyebrow', 'Intro label', 'text', 'AN INDEPENDENT CREATIVE WORLD', 65],
    ['heroIntro', 'Intro text', 'textarea', 'For the love of colour.\nFor the art of everyday living.', 150],
    ['heroTag', 'Caption on painting', 'text', 'A LITTLE COLOUR GOES A LONG WAY', 65],
    ['heroScroll', 'Scroll prompt', 'text', 'SCROLL TO WANDER', 32],
    ['heroFooter', 'Text below the painting', 'textarea', 'Original paintings. Art prints.\nSomething that feels like you.', 150],
    ['heroEdition', 'Edition label', 'text', 'BOMAS / VOL. 01', 36],
  ] },
  { title: 'Collection', fields: [
    ['collectionLabel', 'Section label', 'text', '01 / THE COLLECTION', 55],
    ['collectionHeading', 'Homepage collection headline', 'text', 'Follow your eye.', 65],
    ['collectionIntro', 'Collection introduction', 'textarea', 'Two ways to bring\na little art into your world.', 200],
    ['originalsImage', 'Original Paintings cover', 'image', '/assets/botanical-study.png'],
    ['originalsAlt', 'Original Paintings cover description', 'text', 'Botanical Study, illustrative painting concept', 180],
    ['originalsLabel', 'Original Paintings label', 'text', '01 / ONE OF A KIND', 55],
    ['originalsTitle', 'Original Paintings title', 'text', 'Original Paintings', 42],
    ['originalsCopy', 'Original Paintings description', 'textarea', 'Texture, gesture, and a world of their own.', 220],
    ['printsImage', 'Art Prints cover', 'image', '/assets/botanical-study.png'],
    ['printsAlt', 'Art Prints cover description', 'text', 'Art print concept displayed on warm white paper', 180],
    ['printsLabel', 'Art Prints label', 'text', '02 / COLOUR FOR EVERY CORNER', 55],
    ['printsTitle', 'Art Prints title', 'text', 'Art Prints', 42],
    ['printsCopy', 'Art Prints description', 'textarea', 'A piece of the atelier. A place in your everyday.', 220],
    ['printCaption', 'Caption on the print cover', 'text', 'BOTANICAL STUDY / BOMAS ATELIER', 65],
    ['collectionNote', 'Collection note', 'textarea', 'A first look at our world. Artwork shown is illustrative; the BOMAS collection is coming soon.', 250],
  ] },
  { title: 'Navigation and page details', fields: [
    ['collectionTitle', 'Collection page and navigation label', 'text', 'The collection', 42],
    ['menuNote', 'Menu note', 'text', 'BOMAS ATELIER — A LITTLE OUT OF THE ORDINARY.', 90],
    ['statementLabel', 'Closing section label', 'text', 'MADE TO CATCH YOUR EYE. AND STAY A WHILE.', 80],
    ['statementCopy', 'Closing headline', 'textarea', 'A little art.\nA whole lot\nof feeling.', 120],
    ['statementLink', 'Closing button label', 'textarea', 'EXPLORE\nTHE COLLECTION', 45],
    ['footerNote', 'Footer tagline', 'text', 'ART TO LIVE WITH.', 65],
    ['backToTop', 'Back to top label', 'text', 'BACK TO TOP', 36],
    ['homeTitle', 'Homepage browser title', 'text', 'BOMAS Atelier — Art to live with', 85],
    ['homeDescription', 'Homepage search description', 'textarea', 'Discover BOMAS Atelier. A world of original paintings, art prints, and everyday wonder.', 200],
  ] },
];

export const siteFields = Object.fromEntries(sections.flatMap(section => section.fields).map(
  ([key, label, type, initial, limit]) => [key, { label, type, initial, limit }],
));
export const maxSiteImageBytes = 850 * 1024;
