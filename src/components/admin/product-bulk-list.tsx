'use client';

/**
 * BERKATCMS v2 — Daftar produk dengan aksi massal (Task 16).
 * Baris produk bisa dipilih (checkbox), lalu diberi operasi massal:
 * tayangkan / sembunyikan / unggulkan / hapus permanen — semuanya lewat
 * bulkUpdateProductsAction dengan jurnal audit di server.
 */
import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ExternalLink, Eye, EyeOff, Loader2, PackageSearch,
  Star, StarOff, Trash2,
} from 'lucide-react';
import { bulkUpdateProductsAction, type BulkOperation, type BulkOperationResult } from '@/app/admin/product-actions';

export type BulkProductItem = {
  id: string;
  name: string;
  slug: string;
  brand: string | null;
  model: string | null;
  categoryName: string | null;
  image: string | null;
  inStock: boolean;
  isFeatured: boolean;
  priceLabel: string;
  publicHref: string;
  adminHref: string;
};

const currency = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

export function ProductBulkList({ items }: { items: BulkProductItem[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<BulkOperationResult | null>(null);

  const allSelected = items.length > 0 && items.every((item) => selected.has(item.id));
  const selectedCount = selected.size;

  const selectionLabels = useMemo(() => {
    if (!selectedCount) return '';
    const names = items.filter((item) => selected.has(item.id)).map((item) => item.name);
    return `${names.slice(0, 3).join(', ')}${names.length > 3 ? ` +${names.length - 3}` : ''}`;
  }, [items, selected]);

  function toggle(id: string) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(items.map((item) => item.id)));
  }

  function run(operation: BulkOperation) {
    if (!selectedCount) return;
    if (operation === 'delete') {
      const sure = window.confirm(`Hapus ${selectedCount} produk secara permanen?\n\n${selectionLabels}\n\nTindakan ini tidak bisa dibatalkan.`);
      if (!sure) return;
    }
    setResult(null);
    startTransition(async () => {
      const response = await bulkUpdateProductsAction([...selected], operation);
      setResult(response);
      if (!response.error) setSelected(new Set());
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {result?.error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{result.error}</p> : null}
      {result?.notice ? <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{result.notice}</p> : null}

      {/* Bilah aksi massal — muncul saat ada pilihan */}
      <div className={`flex flex-wrap items-center gap-2 rounded-xl border px-4 py-3 text-sm transition ${selectedCount ? 'border-teal-300 bg-teal-50' : 'border-border bg-white'}`}>
        <label className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={toggleAll}
            aria-label="Pilih semua produk di halaman ini"
            className="size-4 accent-teal-800"
          />
          Pilih semua
        </label>
        <span className="text-muted-foreground">{selectedCount ? `${selectedCount} dipilih` : `${items.length} produk di halaman ini`}</span>
        {selectedCount ? (
          <>
            <span className="mx-1 hidden h-5 w-px bg-teal-300 sm:block" />
            <button type="button" disabled={pending} onClick={() => run('show')} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 disabled:opacity-50">
              {pending ? <Loader2 aria-hidden="true" className="size-3.5 animate-spin" /> : <Eye aria-hidden="true" className="size-3.5" />} Tayangkan
            </button>
            <button type="button" disabled={pending} onClick={() => run('hide')} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50">
              <EyeOff aria-hidden="true" className="size-3.5" /> Sembunyikan
            </button>
            <button type="button" disabled={pending} onClick={() => run('feature')} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3 text-xs font-semibold text-amber-800 transition hover:bg-amber-50 disabled:opacity-50">
              <Star aria-hidden="true" className="size-3.5" /> Unggulkan
            </button>
            <button type="button" disabled={pending} onClick={() => run('unfeature')} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50">
              <StarOff aria-hidden="true" className="size-3.5" /> Hilangkan unggulan
            </button>
            <button type="button" disabled={pending} onClick={() => run('delete')} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50">
              <Trash2 aria-hidden="true" className="size-3.5" /> Hapus permanen
            </button>
          </>
        ) : null}
      </div>

      <section aria-label="Daftar produk" className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        <div className="divide-y divide-border">
          {items.map((item) => (
            <article key={item.id} className={`flex flex-col gap-4 p-4 transition sm:flex-row sm:items-center sm:justify-between sm:px-5 ${selected.has(item.id) ? 'bg-teal-50/60' : ''}`}>
              <div className="flex min-w-0 items-center gap-4">
                <input
                  type="checkbox"
                  checked={selected.has(item.id)}
                  onChange={() => toggle(item.id)}
                  aria-label={`Pilih ${item.name}`}
                  className="size-4 shrink-0 accent-teal-800"
                />
                <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-50">
                  {item.image ? <img src={item.image} alt="" loading="lazy" className="size-full object-contain" /> : <PackageSearch aria-hidden="true" className="size-6 text-slate-400" />}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold">{item.name}</h2>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{item.brand || 'Tanpa merek'}{item.model ? ` · ${item.model}` : ''} · {item.categoryName || 'Tanpa kategori'}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className={`rounded-full px-2.5 py-1 font-medium ${item.inStock ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{item.inStock ? 'Tayang di katalog' : 'Disembunyikan'}</span>
                    {item.isFeatured ? <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-800">Unggulan</span> : null}
                    <span className="text-muted-foreground">{item.priceLabel}</span>
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3 pl-8 sm:pl-0">
                <Link href={item.publicHref} target="_blank" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-teal-800"><ExternalLink aria-hidden="true" className="size-3.5" /> Lihat publik</Link>
                <Link href={item.adminHref} className="inline-flex h-9 items-center justify-center rounded-lg border border-border px-3 text-sm font-semibold transition hover:bg-muted">Kelola</Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
