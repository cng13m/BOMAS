import fs from 'node:fs';
const manifestUrl=new URL('../dist/assets/optimized/manifest.json',import.meta.url);
// Web-sized copies made by scripts/optimize-images.ps1; falls back to the original file when missing.
export const images=fs.existsSync(manifestUrl)?JSON.parse(fs.readFileSync(manifestUrl,'utf8').replace(/^﻿/,'')):{};
export const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
// Responsive <img>: smallest suitable file, real dimensions, lazy unless it is above the fold.
export function picture(src,alt,{sizes='100vw',eager=false}={}){
  const info=images[src],attrs=[`alt="${escape(alt)}"`];
  if(info){const variants=Object.entries(info.variants).sort((a,b)=>a[0]-b[0]);
    attrs.unshift(`src="${variants.at(-1)[1]}"`,`srcset="${variants.map(([w,file])=>file+' '+w+'w').join(', ')}"`,`sizes="${sizes}"`);
    attrs.push(`width="${info.width}"`,`height="${info.height}"`);}
  else attrs.unshift(`src="${escape(src)}"`);
  attrs.push(eager?'fetchpriority="high"':'loading="lazy"','decoding="async"');
  return `<img ${attrs.join(' ')}>`;
}
