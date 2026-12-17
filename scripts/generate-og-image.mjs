/**
 * Generator gambar OG (1200x630) untuk Berkat Mandiri Pendingin:
 * hero + overlay gelap + logo + judul brand. Dipakai untuk OpenGraph/Twitter card.
 * Jalankan: node scripts/generate-og-image.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const heroPath = path.join(root, 'public/images/hero/hero-1.png');
const logoPath = path.join(root, 'public/images/logo.svg');
const outPath = path.join(root, 'public/images/og-default.jpg');

const W = 1200;
const H = 630;

// Logo di-embed sebagai data URI agar tampil di overlay
const logoSvg = readFileSync(logoPath, 'utf8');
const logoDataUri = `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString('base64')}`;

const overlay = Buffer.from(`
<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#042f2e" stop-opacity="0.92"/>
      <stop offset="0.55" stop-color="#065f5c" stop-opacity="0.72"/>
      <stop offset="1" stop-color="#0f766e" stop-opacity="0.45"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <g transform="translate(70,86)">
    <image href="${logoDataUri}" width="74" height="74"/>
    <text x="94" y="46" font-family="Georgia, 'Times New Roman', serif" font-size="30" font-weight="700" fill="#ffffff">Berkat Mandiri Pendingin</text>
    <text x="96" y="74" font-family="Arial, Helvetica, sans-serif" font-size="17" fill="#99f6e4">Distributor HVAC Resmi Sejak 2010 — MM2100 Bekasi</text>
  </g>
  <g transform="translate(70,268)">
    <text font-family="Georgia, 'Times New Roman', serif" font-size="52" font-weight="700" fill="#ffffff">
      <tspan x="0" y="0">Pusat Kompresor AC &amp; Sistem</tspan>
      <tspan x="0" y="66">Pendingin Terlengkap Indonesia</tspan>
    </text>
  </g>
  <g transform="translate(70,452)">
    <text font-family="Arial, Helvetica, sans-serif" font-size="21" fill="#ccfbf1">
      <tspan x="0" y="0">500+ varian kompresor ready stock · 25 brand dunia · garansi resmi</tspan>
      <tspan x="0" y="36">Kirim ke 34 provinsi · Konsultasi teknis gratis via WhatsApp</tspan>
    </text>
  </g>
  <g transform="translate(70,556)">
    <rect x="0" y="0" rx="26" width="430" height="46" fill="#0d9488" opacity="0.92"/>
    <text x="26" y="31" font-family="Arial, Helvetica, sans-serif" font-size="19" font-weight="600" fill="#ffffff">www.berkatpendingin.web.id</text>
  </g>
</svg>
`);

async function main() {
  const hero = await sharp(heroPath)
    .resize(W, H, { fit: 'cover', position: 'attention' })
    .toBuffer();
  await sharp(hero)
    .composite([{ input: overlay, top: 0, left: 0 }])
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(outPath);
  const meta = await sharp(outPath).metadata();
  console.log(`OG image dibuat: ${outPath} (${meta.width}x${meta.height})`);
}

main().catch((err) => {
  console.error('GAGAL:', err);
  process.exit(1);
});
