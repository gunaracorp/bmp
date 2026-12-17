'use client';

/**
 * BERKATCMS v2 — Manajer pustaka media (Task 16).
 * Grid kartu media: pratinjau, ukuran, status pemakaian, salin URL, dan
 * penghapusan berkas tak terpakai (dengan dialog konfirmasi + verifikasi
 * ulang di server action).
 */
import { useMemo, useState } from 'react';
import { Check, Copy, HardDrive, Loader2, Trash2, TriangleAlert, UploadCloud } from 'lucide-react';
import { deleteMediaFilesAction, type MediaDeleteState } from '@/app/admin/(dashboard)/media/media-actions';

export type MediaItem = {
  url: string;
  fileName: string;
  bytes: number;
  storage: 'local' | 'blob';
  uploadedAt: string;
  usedCount: number;
  usedBy: string[];
};

const byteFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const dateFormatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

function formatBytes(bytes: number) {
  if (bytes >= 1024 * 1024) return `${byteFormatter.format(bytes / 1024 / 1024)} MB`;
  return `${byteFormatter.format(bytes / 1024)} KB`;
}

export function MediaManager({ items }: { items: MediaItem[] }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<MediaItem | null>(null);
  const [deleteState, setDeleteState] = useState<MediaDeleteState | null>(null);
  const [deleting, setDeleting] = useState(false);

  const sorted = useMemo(
    () => [...items].sort((a, b) => (a.usedCount - b.usedCount) || b.uploadedAt.localeCompare(a.uploadedAt)),
    [items],
  );

  /** Hapus via pemanggilan server action langsung — dialog ditutup HANYA setelah
   *  server menjawab, agar pengiriman tidak dibatalkan oleh unmount. */
  async function handleConfirmDelete() {
    if (!confirmTarget || deleting) return;
    setDeleting(true);
    setDeleteState(null);
    try {
      const formData = new FormData();
      formData.set('paths', confirmTarget.url);
      const response = await deleteMediaFilesAction(null, formData);
      setDeleteState(response);
      if ((response.deleted ?? 0) > 0) setConfirmTarget(null);
    } catch {
      setDeleteState({ error: 'Penghapusan gagal diproses. Coba lagi.' });
    } finally {
      setDeleting(false);
    }
  }

  async function copyUrl(item: MediaItem) {
    const absolute = item.url.startsWith('/') ? `${window.location.origin}${item.url}` : item.url;
    try {
      await navigator.clipboard.writeText(absolute);
      setCopied(item.url);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Clipboard bisa diblokir browser — abaikan tanpa crash.
    }
  }

  if (!items.length) {
    return (
      <section className="rounded-2xl border border-dashed border-border bg-white px-6 py-16 text-center">
        <UploadCloud aria-hidden="true" className="mx-auto size-9 text-teal-700" />
        <h2 className="mt-4 font-semibold">Belum ada berkas media</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          Unggah foto lewat formulir Tambah/Edit Produk — setiap foto otomatis masuk pustaka ini.
        </p>
      </section>
    );
  }

  return (
    <>
      {deleteState?.error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{deleteState.error}</p> : null}
      {deleteState?.deleted ? (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {deleteState.deleted} berkas dihapus{deleteState.skipped?.length ? `, ${deleteState.skipped.length} dilewati karena masih dipakai` : ''}.
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {sorted.map((item) => (
          <article key={item.url} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
            <div className="relative aspect-[4/3] bg-slate-50">
              <img src={item.url} alt={item.fileName} loading="lazy" className="size-full object-contain" />
              <span className={`absolute left-2 top-2 rounded-full px-2.5 py-1 text-xs font-medium ${item.usedCount > 0 ? 'bg-emerald-600/90 text-white' : 'bg-amber-500/90 text-white'}`}>
                {item.usedCount > 0 ? `Dipakai ${item.usedCount}×` : 'Tak terpakai'}
              </span>
              <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-slate-900/70 px-2.5 py-1 text-xs text-white">
                <HardDrive aria-hidden="true" className="size-3" /> {item.storage === 'blob' ? 'Blob' : 'Lokal'}
              </span>
            </div>
            <div className="flex flex-1 flex-col gap-2 p-4">
              <p className="truncate text-xs font-medium" title={item.fileName}>{item.fileName}</p>
              <p className="text-xs text-muted-foreground">{formatBytes(item.bytes)} · {item.uploadedAt ? dateFormatter.format(new Date(item.uploadedAt)) : '—'}</p>
              {item.usedBy.length ? <p className="truncate text-xs text-muted-foreground" title={item.usedBy.join(', ')}>Dipakai: {item.usedBy.join(', ')}</p> : null}
              <div className="mt-auto flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => copyUrl(item)}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold transition hover:bg-muted"
                >
                  {copied === item.url ? <Check aria-hidden="true" className="size-3.5 text-emerald-600" /> : <Copy aria-hidden="true" className="size-3.5" />}
                  {copied === item.url ? 'Tersalin' : 'Salin URL'}
                </button>
                <button
                  type="button"
                  disabled={item.usedCount > 0 || deleting}
                  onClick={() => setConfirmTarget(item)}
                  title={item.usedCount > 0 ? 'Tidak bisa dihapus — masih dipakai produk/artikel' : 'Hapus berkas'}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Trash2 aria-hidden="true" className="size-3.5" /> Hapus
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {confirmTarget ? (
        <div role="dialog" aria-modal="true" aria-label="Konfirmasi hapus media" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700"><TriangleAlert aria-hidden="true" className="size-5" /></span>
              <div>
                <h2 className="font-semibold">Hapus berkas ini?</h2>
                <p className="mt-1 break-all text-sm text-muted-foreground">{confirmTarget.fileName}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Server akan memverifikasi ulang bahwa berkas benar-benar tak terpakai sebelum menghapus. Tindakan ini tidak bisa dibatalkan.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" disabled={deleting} onClick={() => setConfirmTarget(null)} className="inline-flex h-10 items-center rounded-xl border border-border px-4 text-sm font-semibold transition hover:bg-muted disabled:opacity-50">
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white transition hover:bg-red-800 disabled:opacity-60"
              >
                {deleting ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Trash2 aria-hidden="true" className="size-4" />}
                Hapus permanen
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
