/**
 * Düz renkli ikon ve açılış görsellerini üretir.
 * Overpass Black, uygulamanın yazı tipidir. Çıktı resources/ altına yazılır;
 * ardından `npm run android:assets` Android yoğunluklarını üretir.
 */
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'resources');
const fontFile = join(outDir, 'fonts', 'Overpass-Black.ttf');

const AMBER = '#F3AE24';
const AMBER_DEEP = '#DB9613';
const CREAM = '#FCC858';
const INK = '#1D1405';

const bolt = `
  <path fill="${AMBER}" d="M-2,-40 L30,-8 L2,-14 L18,40 L-30,0 L-4,-6 Z"/>
`;

function iconMark({ background }) {
  const plate = background
    ? `<rect width="1024" height="1024" fill="${AMBER}"/>`
    : '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  ${plate}
  <g transform="translate(512 512) scale(0.86) translate(-512 -512)">
    <g transform="translate(492 690)">
      <text
        x="0"
        y="0"
        text-anchor="middle"
        font-family="Overpass Black"
        font-size="520"
        fill="${INK}"
      >M</text>
    </g>
    <g transform="translate(748 332)">
      <circle r="86" fill="${INK}"/>
      ${bolt}
    </g>
  </g>
</svg>`;
}

function splash() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732">
  <rect width="2732" height="2732" fill="${CREAM}"/>
  <rect x="1994" width="738" height="2732" fill="${AMBER_DEEP}"/>
  <g transform="translate(1366 980)">
    <circle r="72" fill="${INK}"/>
    <g transform="scale(0.82)">${bolt}</g>
  </g>
  <text x="1366" y="1188" text-anchor="middle" font-family="Overpass Black" font-size="72" fill="${INK}">İlk basan cevaplar</text>
  <text x="1366" y="1560" text-anchor="middle" font-family="Overpass Black" font-size="250" fill="${INK}">Bilen</text>
  <text x="1366" y="1840" text-anchor="middle" font-family="Overpass Black" font-size="250" fill="${INK}">Kazanır</text>
</svg>`;
}

function background() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="${AMBER}"/>
</svg>`;
}

function render(svg, fileName, width) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: {
      fontFiles: [fontFile],
      loadSystemFonts: false,
      defaultFontFamily: 'Overpass Black',
    },
  });
  const png = resvg.render().asPng();
  const target = join(outDir, fileName);
  writeFileSync(target, png);
  console.log(fileName, png.length);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'icon.svg'), iconMark({ background: true }));
writeFileSync(join(outDir, 'icon-foreground.svg'), iconMark({ background: false }));
writeFileSync(join(outDir, 'splash.svg'), splash());

render(iconMark({ background: true }), 'icon-only.png', 1024);
render(iconMark({ background: false }), 'icon-foreground.png', 1024);
render(background(), 'icon-background.png', 1024);
render(splash(), 'splash.png', 2732);
copyFileSync(join(outDir, 'splash.png'), join(outDir, 'splash-dark.png'));
console.log('splash-dark.png copied');
