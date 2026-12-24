import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import toIco from 'to-ico';
import potrace from 'potrace';

const INPUT = 'logo.png'; // High-res square logo (SVG or PNG)
const OUT_DIR = 'public';
const BRAND_BG = '#1a051d'; // Background color for tiles & banner

const pngSizes = [
  { name: 'favicon-16x16.png', w: 16, h: 16 },
  { name: 'favicon-32x32.png', w: 32, h: 32 },
  { name: 'apple-touch-icon.png', w: 180, h: 180 },
  { name: 'android-chrome-192x192.png', w: 192, h: 192 },
  { name: 'android-chrome-512x512.png', w: 512, h: 512 },
  { name: 'mstile-70x70.png', w: 70, h: 70 },
  { name: 'mstile-144x144.png', w: 144, h: 144 },
  { name: 'mstile-150x150.png', w: 150, h: 150 },
  { name: 'mstile-310x310.png', w: 310, h: 310 },
];

await fs.mkdir(OUT_DIR, { recursive: true });

// 1. Generate all square PNGs
for (const { name, w, h } of pngSizes) {
  await sharp(INPUT)
    .resize(w, h, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(path.join(OUT_DIR, name));
}

// 2. Generate wide Windows tile (mstile-310x150.png)
const tileLogo = await sharp(INPUT).resize(110, 110, { fit: 'contain' }).toBuffer();
await sharp({
  create: { width: 310, height: 150, channels: 4, background: BRAND_BG },
})
  .composite([{ input: tileLogo, gravity: 'center' }])
  .png()
  .toFile(path.join(OUT_DIR, 'mstile-310x150.png'));

// 3. Generate multi-size favicon.ico (16, 32, 48)
const icoBuffers = await Promise.all(
  [16, 32, 48].map(size =>
    sharp(INPUT)
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer(),
  ),
);
const ico = await toIco(icoBuffers);
await fs.writeFile(path.join(OUT_DIR, 'favicon.ico'), ico);

// 4. Generate 1200x630 OpenGraph banner.png
const bannerLogo = await sharp(INPUT).resize(280, 280, { fit: 'contain' }).toBuffer();
await sharp({
  create: { width: 1200, height: 630, channels: 4, background: BRAND_BG },
})
  .composite([{ input: bannerLogo, gravity: 'center' }])
  .png()
  .toFile(path.join(OUT_DIR, 'banner.png'));

// 5. Generate browserconfig.xml
const browserConfig = `<?xml version='1.0' encoding='utf-8'?>
<browserconfig>
  <msapplication>
    <tile>
      <square70x70logo src='/mstile-70x70.png'/>
      <square150x150logo src='/mstile-150x150.png'/>
      <square310x310logo src='/mstile-310x310.png'/>
      <wide310x150logo src='/mstile-310x150.png'/>
      <TileColor>${BRAND_BG}</TileColor>
    </tile>
  </msapplication>
</browserconfig>
`;
await fs.writeFile(path.join(OUT_DIR, 'browserconfig.xml'), browserConfig);

console.log(`Done! Generated assets in ./${OUT_DIR}`);

const svg = await new Promise((resolve, reject) => {
  potrace.trace(INPUT, { color: '#000000', threshold: 180 }, (err, result) =>
    err ? reject(err) : resolve(result),
  );
});

await fs.writeFile(path.join(OUT_DIR, 'safari-pinned-tab.svg'), svg);
