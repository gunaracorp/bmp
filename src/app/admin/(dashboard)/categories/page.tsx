import Link from 'next/link';
import { CircleAlert, CircleCheck, Pencil, Trash2 } from 'lucide-react';
import { createCategoryAction, deleteCategoryAction, updateCategoryAction } from '@/app/admin/product-actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getCategoryProductCounts } from '@/lib/cms-db';

export const metadata = { title: 'Kategori katalog', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const inputClass = 'h-10 rounded-md border border-input bg-background px-3 text-sm';
type PageProps = { searchParams: Promise<{ edit?: string; saved?: string; error?: string }> };

const savedMessages: Record<string, string> = {
  created: 'Kategori baru berhasil dibuat dan langsung muncul di katalog publik.',
  updated: 'Kategori berhasil diperbarui.',
  deleted: 'Kategori dihapus.',
};
const errorMessages: Record<string, string> = {
  validation: 'Nama kategori minimal 3 karakter dan urutan harus angka 0–999.',
  slug: 'Slug kategori sudah dipakai. Gunakan nama lain atau ubah slug.',
  image: 'URL gambar kategori harus HTTPS yang valid.',
  'in-use': 'Kategori tidak bisa dihapus karena masih dipakai produk. Pindahkan produknya terlebih dahulu.',
  'not-found': 'Kategori tidak ditemukan.',
};

export default async function AdminCategoriesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const counts = await getCategoryProductCounts();
  const editing = params.edit ? counts.find((row) => row.category.id === params.edit) : null;
  const number = new Intl.NumberFormat('id-ID');

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">BerkatCMS v2 · Katalog</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Kategori produk</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Kategori menjadi navigasi utama katalog publik, breadcrumb, dan URL <code className="rounded bg-muted px-1">/produk/kategori/…</code> yang terindeks Google.
        </p>
      </header>

      {params.saved && savedMessages[params.saved] ? (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CircleCheck aria-hidden="true" className="size-4 shrink-0" /> {savedMessages[params.saved]}</p>
      ) : null}
      {params.error && errorMessages[params.error] ? (
        <p role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><CircleAlert aria-hidden="true" className="size-4 shrink-0" /> {errorMessages[params.error]}</p>
      ) : null}

      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-teal-800">
          {editing ? `Edit kategori: ${editing.category.name}` : 'Tambah kategori baru'}
        </h2>
        <form action={editing ? updateCategoryAction : createCategoryAction} className="mt-4 grid gap-4 sm:grid-cols-2">
          {editing ? <input type="hidden" name="id" value={editing.category.id} /> : null}
          <label className="flex flex-col gap-2 text-sm font-medium">
            Nama kategori
            <Input name="name" required minLength={3} maxLength={90} defaultValue={editing?.category.name} placeholder="Contoh: Split AC" />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Slug URL
            <Input name="slug" maxLength={120} defaultValue={editing?.category.slug} placeholder="split-ac (kosongkan untuk otomatis)" />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
            Deskripsi singkat
            <Input name="description" maxLength={500} defaultValue={editing?.category.description ?? ''} placeholder="Dipakai sebagai meta description halaman kategori — penting untuk SEO." />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            URL gambar kategori (opsional)
            <Input name="image" type="url" inputMode="url" maxLength={2048} defaultValue={editing?.category.image ?? ''} placeholder="https://…" />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Urutan tampil
            <Input name="sortOrder" inputMode="numeric" pattern="\d*" maxLength={3} defaultValue={String(editing?.category.sortOrder ?? 50)} />
          </label>
          <div className="flex items-center gap-3 sm:col-span-2">
            <Button type="submit" className="h-10 bg-teal-900 px-5 text-white hover:bg-teal-800">
              {editing ? 'Simpan perubahan kategori' : 'Buat kategori'}
            </Button>
            {editing ? (
              <Link href="/admin/categories" className="text-sm font-medium text-muted-foreground hover:text-teal-800">Batal edit</Link>
            ) : null}
          </div>
        </form>
      </section>

      <section aria-label="Daftar kategori" className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        <div className="divide-y divide-border">
          {counts.map(({ category, count }) => (
            <article key={category.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="truncate text-sm font-semibold">{category.name}</h3>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{number.format(Number(count))} produk</span>
                </div>
                <p className="mt-1 truncate text-xs text-muted-foreground">/produk/kategori/{category.slug} · urutan {category.sortOrder}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link href={`/produk/kategori/${category.slug}`} target="_blank" className="text-xs font-medium text-muted-foreground hover:text-teal-800">Lihat publik</Link>
                <Link href={`/admin/categories?edit=${category.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted">
                  <Pencil aria-hidden="true" className="size-3.5" /> Edit
                </Link>
                <form action={deleteCategoryAction}>
                  <input type="hidden" name="id" value={category.id} />
                  <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 px-3 text-sm font-semibold text-red-700 transition hover:bg-red-50" disabled={Number(count) > 0} title={Number(count) > 0 ? 'Kategori masih dipakai produk' : 'Hapus kategori'}>
                    <Trash2 aria-hidden="true" className="size-3.5" /> Hapus
                  </button>
                </form>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
