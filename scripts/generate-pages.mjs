import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {renderIcons} from './icons.mjs';
import {picture} from './gallery.mjs';
import {siteFields} from '../dist/site-fields.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../dist');
let home=fs.readFileSync(path.join(root,'index.html'),'utf8');
// Keep the homepage focused on browsing art immediately after the hero.
home=home.replace(/<section class="scroll-story"[\s\S]*?<\/section>/,'').replace(/<section class="intro"[\s\S]*?<\/section>/,'');
home=home.replace(/<a href="#atelier">Our world[\s\S]*?<\/a>/g,'').replace('02 / THE COLLECTION','01 / THE COLLECTION');
home=home.replace('href="#atelier" class="scroll-link"','href="#collection" class="scroll-link"');
home=renderIcons(home);
// Category covers: concept fallback. The Worker swaps in the covers chosen in the studio before sending the page.
for(const type of ['originals','prints'])home=home.replace(new RegExp(`(<a class="work reveal" id="${type}"[\\s\\S]*?)<img [^>]*>`),(_,before)=>before+picture('assets/botanical-study.png',siteFields[type+'Alt'].initial,{sizes:'(max-width:600px) 90vw, 45vw'}));
// Hero painting: web-sized copy, loaded first.
home=home.replace(/(<a href="collection.html" class="hero-art"[^>]*>)<img [^>]*?alt="([^"]*)"[^>]*>/,(_,a)=>a+picture('assets/botanical-study.png',siteFields.heroAlt.initial,{sizes:'(max-width:600px) 80vw, 25vw',eager:true}));
if(!home.includes('href="pages.css"'))home=home.replace('</head>','<link rel="stylesheet" href="pages.css"></head>');
home=home.replace(/<dialog[\s\S]*?<\/dialog>/,'');
home=home.replace(/<button class="work reveal" id="(originals|prints)"[^>]*>([\s\S]*?)<\/button>/g,(_,type,content)=>`<a class="work reveal" id="${type}" href="${type==='originals'?'original-paintings':'art-prints'}.html">${content}</a>`);
home=home.replace(/<div class="categories reveal"[\s\S]*?<\/div>/,`<nav class="categories reveal" aria-label="Collection pages"><a href="collection.html">All works ↗</a><a href="original-paintings.html">Original Paintings ↗</a><a href="art-prints.html">Art Prints ↗</a></nav>`);
home=home.replace(/href="#collection"/g,'href="collection.html"').replace(/href="#originals"/g,'href="original-paintings.html"').replace(/href="#prints"/g,'href="art-prints.html"').replace(/ data-category="[^"]*"/g,'');
home=home.replace('href="collection.html" class="scroll-link"','href="#collection" class="scroll-link"');
if(!home.includes('src="/site-content.js"'))home=home.replace('</head>','<script type="module" src="/site-content.js"></script></head>');
fs.writeFileSync(path.join(root,'index.html'),home);
const head=home.slice(0,home.indexOf('<body>'));
const sharedStart=home.slice(home.indexOf('<div class="progress"'),home.indexOf('<main>')).replace(/href="#home"/g,'href="index.html"').replace(/href="#atelier"/g,'href="index.html#atelier"');
const footer=home.slice(home.indexOf('<footer>'),home.indexOf('<script src=')).replace(/href="#home"/g,'href="#top"').replace('class="footer-brand" href="#top"','class="footer-brand" href="index.html"').replace(/href="#atelier"/g,'href="index.html#atelier"');
const tabs=(active)=>`<nav class="page-tabs" aria-label="Browse collection"><a href="collection.html" ${active==='collection'?'aria-current="page"':''}>The Collection</a><a href="original-paintings.html" ${active==='originals'?'aria-current="page"':''}>Original Paintings</a><a href="art-prints.html" ${active==='prints'?'aria-current="page"':''}>Art Prints</a></nav>`;
function save(file,title,description,body){const pageHead=head.replace(/<title>.*?<\/title>/,`<title>${title} — BOMAS Atelier</title>`).replace(/name="description" content="[^"]*"/,`name="description" content="${description}"`);fs.writeFileSync(path.join(root,file),renderIcons(`${pageHead}<body class="interior" id="top">${sharedStart}<main>${body}</main>${footer}<script src="app.js"></script></body></html>\n`));}
const collection=home.match(/<section id="collection"[\s\S]*?<\/section>/)[0].replace(/<nav class="categories reveal"[\s\S]*?<\/nav>/,'').replace(/<div class="collection-top reveal">[\s\S]*?<\/div><p>[\s\S]*?<\/p><\/div>/,'');
save('collection.html','The Collection','Explore original paintings and art prints from BOMAS Atelier.',`<section class="page-intro category-intro"><h1>The <em>collection.</em></h1></section>${collection}`);
const liveGallery=type=>`<div data-live-gallery="${type}"><section class="artwork-gallery" aria-label="${type==='originals'?'Original paintings':'Art prints'}"></section><div class="catalog-controls"><p role="status">Loading ${type==='originals'?'paintings':'prints'}…</p><button class="text-link" type="button" hidden>Load more works</button></div></div><script type="module" src="/catalog.js"></script>`;
for(const original of [true,false]){const title=original?'Original Paintings':'Art Prints';save(original?'original-paintings.html':'art-prints.html',title,`Discover the ${title.toLowerCase()} collection at BOMAS Atelier.`,`<section class="page-intro category-intro"><h1>${original?'Original <em>paintings.</em>':'Art <em>prints.</em>'}</h1></section>${liveGallery(original?'originals':'prints')}`);}
save('artwork.html','Artwork','Artwork details from BOMAS Atelier.','<section id="live-artwork" class="listing-wrap" aria-live="polite"><a class="listing-back" href="/collection.html">← The collection</a><p>Loading artwork…</p></section><script type="module" src="/catalog.js"></script>');
console.log('Updated homepage and generated the collection, category and artwork pages.');

