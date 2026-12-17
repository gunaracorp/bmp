'use server';

/**
 * BERKATCMS v2 — Action pustaka media (Task 16).
 * Hapus berkas upload yang TIDAK dipakai produk/artikel mana pun.
 * Keamanan: wajib sesi admin; verifikasi ulang pemakaian di server
 * (bukan percaya payload client); path lokal divalidasi tetap di dalam
 * public/uploads; URL blob hanya dihapus bila memang berawalan folder
 * upload katalog.
 */
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getAdminUser } from '@/lib/auth';
import { recordActivity } from '@/lib/cms-db';

const ALLOWED_LOCAL_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const BLOB_PREFIX = 'product-catalog/uploads/';

export type MediaDeleteState = { error?: string; deleted?: number; skipped?: string[] };

export async function deleteMediaFilesAction(_prev: unknown, formData: FormData): Promise<MediaDeleteState> {
  const user = await getAdminUser().catch(() => null);
  if (!user) redirect('/admin/login');

  const rawPaths = formData.getAll('paths').filter((entry): entry is string => typeof entry === 'string');
  if (!rawPaths.length) return { error: 'Tidak ada berkas yang dipilih.' };
  if (rawPaths.length > 100) return { error: 'Maksimal 100 berkas per operasi.' };

  // Verifikasi ulang pemakaian di server sebelum menghapus apa pun.
  const { getAdminArticles, getAdminProducts } = await import('@/lib/cms-db');
  const [products, articles] = await Promise.all([getAdminProducts(), getAdminArticles()]);
  const haystacks: string[] = [];
  for (const { product } of products) {
    if (product.images) haystacks.push(product.images);
    if (product.specifications) haystacks.push(product.specifications);
  }
  for (const article of articles) {
    if (article.coverImage) haystacks.push(article.coverImage);
  }

  const skipped: string[] = [];
  let deleted = 0;
  const deletedLabels: string[] = [];

  for (const rawPath of rawPaths.slice(0, 100)) {
    const target = rawPath.trim().slice(0, 2000);
    if (haystacks.some((hay) => hay.includes(target))) {
      skipped.push(target);
      continue;
    }

    if (target.startsWith('/uploads/')) {
      // Path lokal — pastikan tetap di dalam folder upload yang diizinkan.
      const absolute = path.resolve(process.cwd(), 'public', target.replace(/^\//, ''));
      if (!absolute.startsWith(ALLOWED_LOCAL_DIR + path.sep)) {
        skipped.push(target);
        continue;
      }
      try {
        await unlink(absolute);
        deleted += 1;
        deletedLabels.push(path.basename(absolute));
      } catch {
        skipped.push(target);
      }
      continue;
    }

    // URL blob — hanya folder upload katalog yang boleh dihapus.
    if (target.startsWith('https://') && target.includes(BLOB_PREFIX)) {
      try {
        const { del } = await import('@vercel/blob');
        await del(target);
        deleted += 1;
        deletedLabels.push(target.split('/').pop() || target);
      } catch {
        skipped.push(target);
      }
      continue;
    }

    skipped.push(target);
  }

  if (deleted > 0) {
    try {
      await recordActivity({
        actorEmail: user.email,
        actorName: user.name,
        action: 'delete',
        entityType: 'media',
        entityId: null,
        entityLabel: `${deleted} berkas media dihapus`,
        detail: deletedLabels.slice(0, 12).join(', ') + (deletedLabels.length > 12 ? ' …' : ''),
      });
    } catch {
      // Audit tidak boleh menggagalkan penghapusan.
    }
  }

  revalidatePath('/admin/media');
  if (deleted > 0 && !skipped.length) return { deleted };
  if (deleted > 0 && skipped.length) return { deleted, skipped };
  return { error: 'Tidak ada berkas yang terhapus. Semua berkas masih dipakai produk/artikel.', skipped };
}
