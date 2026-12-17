import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { put } from '@vercel/blob';
import { getAdminUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * BERKATCMS v2 — Upload gambar produk langsung dari dashboard.
 *
 * • Hanya admin yang login (sesi lokal atau Neon Auth).
 * • Validasi: raster jpg/png/webp/gif/bmp/tiff, maksimal 20 MB per file.
 * • Pemrosesan sharp: auto-rotate EXIF, maksimal sisi 1600 px, format WebP
 *   kualitas 86, watermark katalog di pojok kanan bawah.
 * • Penyimpanan: Vercel Blob bila token produksi tersedia; selain itu
 *   fallback ke folder publik `public/uploads/products` (mode lokal/dev).
 * • Deduplikasi berbasis sha256 → nama file deterministik, upload ulang
 *   gambar yang sama tidak menumpuk storage.
 */

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
const OUTPUT_EDGE = 1600;
const WATERMARK_LABEL = 'BERKAT MANDIRI PENDINGIN';
const ALLOWED_MIME = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/tiff',
  'image/avif',
]);
const MAX_BATCH = 8;

function createWatermarkSvg(width: number) {
  const height = Math.max(38, Math.round(width * 0.12));
  const fontSize = Math.max(12, Math.round(width * 0.032));
  const safeLabel = WATERMARK_LABEL.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return {
    height,
    input: Buffer.from(
      `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="${width - 4}" height="${height - 4}" rx="9" fill="#0f766e" fill-opacity="0.72"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="Arial,sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="0.4" fill="#ffffff">${safeLabel}</text></svg>`,
    ),
  };
}

export async function POST(request: Request) {
  const user = await getAdminUser().catch(() => null);
  if (!user) {
    return Response.json({ error: 'unauthorized', message: 'Sesi admin tidak aktif.' }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: 'bad_request', message: 'Format permintaan tidak valid.' }, { status: 400 });
  }

  const files = formData.getAll('files').filter((entry): entry is File => entry instanceof File);
  if (!files.length) {
    return Response.json({ error: 'bad_request', message: 'Tidak ada file yang dikirim.' }, { status: 400 });
  }
  if (files.length > MAX_BATCH) {
    return Response.json({ error: 'bad_request', message: `Maksimal ${MAX_BATCH} file per unggahan.` }, { status: 400 });
  }

  const uploaded: { url: string; width: number; height: number; bytes: number; fileName: string }[] = [];
  const errors: { fileName: string; message: string }[] = [];

  for (const file of files) {
    try {
      if (!ALLOWED_MIME.has(file.type)) {
        errors.push({ fileName: file.name, message: 'Format tidak didukung (gunakan JPG, PNG, WebP, GIF, BMP, atau TIFF).' });
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        errors.push({ fileName: file.name, message: 'Ukuran melebihi 20 MB.' });
        continue;
      }

      const input = Buffer.from(await file.arrayBuffer());
      if (!input.length) {
        errors.push({ fileName: file.name, message: 'File kosong.' });
        continue;
      }

      const pipeline = sharp(input, { failOn: 'error', limitInputPixels: MAX_PIXELS, animated: false });
      const metadata = await pipeline.metadata();
      if (!metadata.format || !metadata.width || !metadata.height) {
        errors.push({ fileName: file.name, message: 'File bukan gambar raster yang valid.' });
        continue;
      }

      const normalized = await pipeline.rotate()
        .resize({ width: OUTPUT_EDGE, height: OUTPUT_EDGE, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 86, effort: 4 })
        .toBuffer({ resolveWithObject: true });

      const overlayWidth = Math.min(Math.max(200, Math.round(normalized.info.width * 0.44)), 520, normalized.info.width);
      const watermark = createWatermarkSvg(overlayWidth);
      const finalImage = await sharp(normalized.data).composite([{
        input: watermark.input,
        left: Math.max(0, normalized.info.width - overlayWidth - Math.max(14, Math.round(normalized.info.width * 0.02))),
        top: Math.max(0, normalized.info.height - watermark.height - Math.max(14, Math.round(normalized.info.height * 0.02))),
      }]).webp({ quality: 86, effort: 4 }).toBuffer();

      const sha256 = createHash('sha256').update(finalImage).digest('hex');
      const url = await storeImage(sha256, finalImage);
      uploaded.push({
        url,
        width: normalized.info.width,
        height: normalized.info.height,
        bytes: finalImage.byteLength,
        fileName: file.name,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 200) : 'Pemrosesan gambar gagal.';
      errors.push({ fileName: file.name, message });
    }
  }

  if (!uploaded.length) {
    return Response.json({ error: 'invalid', message: 'Tidak ada file yang berhasil diproses.', errors }, { status: 422 });
  }
  return Response.json({ uploaded, errors });
}

async function storeImage(sha256: string, image: Buffer): Promise<string> {
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (blobToken) {
    const blob = await put(`product-catalog/uploads/${sha256.slice(0, 2)}/${sha256}-cmsv2.webp`, image, {
      access: 'public',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'image/webp',
      cacheControlMaxAge: 31_536_000,
    });
    return blob.url;
  }

  // Mode lokal/dev: simpan ke folder publik agar langsung bisa disajikan.
  const relativeDir = path.join('public', 'uploads', 'products');
  const absoluteDir = path.join(process.cwd(), relativeDir);
  await mkdir(absoluteDir, { recursive: true });
  const fileName = `${sha256}.webp`;
  await writeFile(path.join(absoluteDir, fileName), image);
  return `/uploads/products/${fileName}`;
}
