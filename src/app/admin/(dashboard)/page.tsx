import Link from 'next/link';
import {
  Activity, ArrowUpRight, Eye, FilePlus2, FileText, FileSpreadsheet, FolderTree,
  Globe2, Package, PackagePlus, Users,
} from 'lucide-react';
import { getActivityFeed, getAdminStats, getCmsRecentArticles, getTopViewedProducts } from '@/lib/cms-db';

export const metadata = { title: 'Ringkasan CMS', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const number = new Intl.NumberFormat('id-ID');
const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

const actionLabels: Record<string, string> = {
  create: 'Membuat', update: 'Memperbarui', delete: 'Menghapus', duplicate: 'Menduplikat', import: 'Mengimpor', setting: 'Mengatur', login: 'Login',
};
const entityLabels: Record<string, string> = {
  product: 'produk', category: 'kategori', article: 'artikel', setting: 'pengaturan', csv: 'CSV', auth: 'keamanan', media: 'media',
};

export default async function AdminDashboardPage() {
  const [stats, topProducts, activity, articles] = await Promise.all([
    getAdminStats(),
    getTopViewedProducts(5),
    getActivityFeed(8),
    getCmsRecentArticles(4),
  ]);

  const statsCards = [
    { label: 'Produk katalog', value: stats.productCount, note: `${number.format(stats.publishedProductCount)} tayang publik`, icon: Package, href: '/admin/products' },
    { label: 'Kategori', value: stats.categoryCount, note: 'Navigasi & URL katalog', icon: FolderTree, href: '/admin/categories' },
    { label: 'Total dilihat', value: stats.totalViews, note: 'Akumulasi halaman produk', icon: Eye, href: '/admin/products' },
    { label: 'Leads masuk', value: stats.leadCount, note: 'Form penawaran & kontak', icon: Users, href: '/admin/leads' },
    { label: 'Artikel SEO', value: stats.articleCount, note: `${number.format(stats.publishedArticleCount)} terbit`, icon: FileText, href: '/admin/articles' },
  ];

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8">
      <header className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">BerkatCMS v2 · Pusat kendali</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Ringkasan</h1>
          <p className="mt-2 text-sm text-muted-foreground">Satu dashboard untuk katalog, konten, dan SEO berkatpendingin.web.id.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/admin/products/new" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-900 px-4 text-sm font-semibold text-white transition hover:bg-teal-800">
            <PackagePlus aria-hidden="true" className="size-4" /> Tambah produk
          </Link>
          <Link href="/admin/tools" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-white px-4 text-sm font-semibold transition hover:bg-muted">
            <FileSpreadsheet aria-hidden="true" className="size-4" /> Impor / ekspor CSV
          </Link>
          <Link href="/admin/articles/new" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-white px-4 text-sm font-semibold transition hover:bg-muted">
            <FilePlus2 aria-hidden="true" className="size-4" /> Tulis artikel
          </Link>
        </div>
      </header>

      <section aria-label="Statistik CMS" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {statsCards.map(({ label, value, note, icon: Icon, href }) => (
          <Link key={label} href={href} className="group rounded-2xl border border-border bg-white p-5 shadow-sm transition hover:border-teal-300 hover:shadow">
            <div className="flex items-start justify-between">
              <p className="text-sm font-medium text-muted-foreground">{label}</p>
              <span className="flex size-9 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><Icon aria-hidden="true" className="size-4" /></span>
            </div>
            <p className="mt-4 text-3xl font-semibold tracking-tight">{number.format(value)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{note}</p>
          </Link>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div><h2 className="font-semibold">Produk terpopuler</h2><p className="mt-1 text-sm text-muted-foreground">Berdasarkan jumlah kunjungan halaman.</p></div>
            <Link href="/admin/products" className="inline-flex items-center gap-1 text-sm font-medium text-teal-800 hover:text-teal-950">Semua produk <ArrowUpRight aria-hidden="true" className="size-4" /></Link>
          </div>
          {topProducts.length ? (
            <ol className="divide-y divide-border">
              {topProducts.map(({ product, categoryName }, index) => (
                <li key={product.id}>
                  <Link href={`/admin/products/${product.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-muted/50">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal-50 text-xs font-bold text-teal-800">{index + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{product.model || product.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{categoryName || 'Tanpa kategori'}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"><Eye aria-hidden="true" className="size-3.5" /> {number.format(product.viewCount)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <div className="px-5 py-10 text-center text-sm text-muted-foreground">Belum ada data kunjungan.</div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div><h2 className="flex items-center gap-2 font-semibold"><Activity aria-hidden="true" className="size-4 text-teal-800" /> Jurnal aktivitas</h2><p className="mt-1 text-sm text-muted-foreground">Audit trail semua perubahan CMS.</p></div>
          </div>
          {activity.length ? (
            <ol className="divide-y divide-border">
              {activity.map((entry) => (
                <li key={entry.id} className="flex flex-col gap-1 px-5 py-3">
                  <p className="text-sm">
                    <span className="font-semibold">{actionLabels[entry.action] ?? entry.action}</span>
                    {' '}{entityLabels[entry.entityType] ?? entry.entityType}{' '}
                    <span className="font-medium text-teal-900">{entry.entityLabel}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">{entry.actorName} · <time dateTime={entry.createdAt.toISOString()}>{dateTime.format(entry.createdAt)}</time>{entry.detail ? ` · ${entry.detail}` : ''}</p>
                </li>
              ))}
            </ol>
          ) : (
            <div className="px-5 py-10 text-center text-sm text-muted-foreground">Belum ada aktivitas — mulai dengan menambah produk.</div>
          )}
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-semibold">Aktivitas artikel</h2><p className="mt-1 text-sm text-muted-foreground">Konten SEO terbaru.</p></div>
          <Link href="/admin/articles" className="inline-flex items-center gap-1 text-sm font-medium text-teal-800 hover:text-teal-950">Semua artikel <ArrowUpRight aria-hidden="true" className="size-4" /></Link>
        </div>
        {articles.length ? (
          <div className="divide-y divide-border">
            {articles.map((article) => (
              <Link key={article.id} href={`/admin/articles/${article.id}`} className="flex flex-col gap-3 px-5 py-4 transition hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <span className="min-w-0"><span className="block truncate text-sm font-medium">{article.title || 'Tanpa judul'}</span><span className="mt-1 block truncate text-xs text-muted-foreground">/insights/{article.slug}</span></span>
                <span className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                  <span className={`rounded-full px-2.5 py-1 font-medium ${article.status === 'published' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>{article.status === 'published' ? 'Terbit' : 'Draft'}</span>
                  <time dateTime={article.updatedAt.toISOString()}>{dateTime.format(article.updatedAt)}</time>
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <Globe2 aria-hidden="true" className="mx-auto size-8 text-teal-700" />
            <p className="mt-3 font-medium">Belum ada artikel</p>
            <p className="mt-1 text-sm text-muted-foreground">Artikel mendongkrak kata kunci jangka panjang untuk Google &amp; AI.</p>
            <Link href="/admin/articles/new" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-teal-800">Buat artikel pertama <ArrowUpRight aria-hidden="true" className="size-4" /></Link>
          </div>
        )}
      </section>
    </div>
  );
}
