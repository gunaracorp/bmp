import type { Metadata } from 'next';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { MediaManager, type MediaItem } from '@/components/admin/media-manager';
import { getAdminArticles, getAdminProducts } from '@/lib/cms-db';

export const metadata: Metadata = { title: 'Pustaka media', robots: { index: false, follow: false } };

export const dynamic = 'force-dynamic';

const LOCAL_UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads', 'products');
const LOCAL_URL_PREFIX = '/uploads/products/';
const BLOB_PREFIX = 'product-catalog/uploads/';

/** Ambil daftar file lokal (nama + ukuran + waktu simpan) dari public/uploads/products. */
async function scanLocalUploads(): Promise<MediaItem[]> {
  let entries: string[];
  try {
    entries = await readdir(LOCAL_UPLOAD_DIR);
  } catch {
    return [];
  }
  const items: MediaItem[] = [];
  for (const fileName of entries.sort()) {
    if (!/\.(webp|jpg|jpeg|png|gif|avif)$/i.test(fileName)) continue;
    try {
      const info = await stat(path.join(LOCAL_UPLOAD_DIR, fileName));
      if (!info.isFile()) continue;
      items.push({
        url: `${LOCAL_URL_PREFIX}${fileName}`,
        fileName,
        bytes: info.size,
        storage: 'local',
        uploadedAt: info.mtime.toISOString(),
        usedCount: 0,
        usedBy: [],
      });
    } catch {
      // File bisa saja hilang di antara readdir dan stat — abaikan.
    }
  }
  return items;
}

/** Daftar blob produksi (Vercel Blob) — hanya aktif dengan token. */
async function scanBlobUploads(): Promise<MediaItem[]> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return [];
  try {
    const { list } = await import('@vercel/blob');
    const blobs = await list({ prefix: BLOB_PREFIX, limit: 1000 });
    return blobs.blobs.map((blob) => ({
      url: blob.url,
      fileName: blob.pathname.split('/').pop() || blob.pathname,
      bytes: blob.size,
      storage: 'blob' as const,
      uploadedAt: blob.uploadedAt instanceof Date ? blob.uploadedAt.toISOString() : String(blob.uploadedAt ?? ''),
      usedCount: 0,
      usedBy: [],
    }));
  } catch (error) {
    console.error('[media] gagal membaca daftar blob', error);
    return [];
  }
}

/**
 * Hitung pemakaian setiap file di seluruh katalog & artikel: foto utama,
 * galeri JSON (_gallery), dan cover artikel. Pencocokan berbasis substring
 * URL — aman untuk path lokal maupun URL blob absolut.
 */
async function annotateUsage(items: MediaItem[]) {
  if (!items.length) return items;
  const [products, articles] = await Promise.all([getAdminProducts(), getAdminArticles()]);
  const haystacks: string[] = [];
  const labels: string[] = [];
  for (const { product } of products) {
    const label = product.name || product.slug;
    if (product.images) { haystacks.push(product.images); labels.push(label); }
    if (product.specifications) { haystacks.push(product.specifications); labels.push(label); }
  }
  for (const article of articles) {
    if (article.coverImage) { haystacks.push(article.coverImage); labels.push(article.title || article.slug); }
  }

  for (const item of items) {
    const needle = item.storage === 'local' ? item.url : item.fileName;
    if (!needle) continue;
    for (let index = 0; index < haystacks.length; index += 1) {
      if (haystacks[index].includes(needle)) {
        item.usedCount += 1;
        if (!item.usedBy.includes(labels[index]) && item.usedBy.length < 4) item.usedBy.push(labels[index]);
      }
    }
  }
  return items;
}

export default async function AdminMediaPage() {
  const [localItems, blobItems] = await Promise.all([scanLocalUploads(), scanBlobUploads()]);
  const items = await annotateUsage([...blobItems, ...localItems]);

  const totalBytes = items.reduce((sum, item) => sum + item.bytes, 0);
  const unusedCount = items.filter((item) => item.usedCount === 0).length;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Pustaka media</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Media upload</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Semua foto yang diunggah lewat formulir produk tersimpan di sini. File yang tidak lagi dipakai produk
            mana pun boleh dihapus untuk menjaga storage tetap ramping.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          <span className="rounded-xl border border-border bg-white px-4 py-3 shadow-sm"><strong>{items.length}</strong> <span className="text-muted-foreground">berkas</span></span>
          <span className="rounded-xl border border-border bg-white px-4 py-3 shadow-sm"><strong>{(totalBytes / 1024 / 1024).toFixed(2)}</strong> <span className="text-muted-foreground">MB total</span></span>
          <span className="rounded-xl border border-border bg-white px-4 py-3 shadow-sm"><strong>{unusedCount}</strong> <span className="text-muted-foreground">tak terpakai</span></span>
        </div>
      </header>
      <MediaManager items={items} />
    </div>
  );
}
