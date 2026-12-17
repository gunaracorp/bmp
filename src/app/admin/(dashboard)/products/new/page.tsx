import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { createProductAction } from '@/app/admin/product-actions';
import { ProductForm } from '@/components/admin/product-form';
import { getCategoryList } from '@/lib/cms-db';
import { SITE_URL } from '@/lib/site';

export const metadata = { title: 'Tambah produk', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function AdminNewProductPage() {
  const categories = await getCategoryList();

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <Link href="/admin/products" className="inline-flex w-fit items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-teal-800">
        <ArrowLeft aria-hidden="true" className="size-4" /> Kembali ke katalog
      </Link>
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">BerkatCMS v2 · Katalog</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Tambah produk baru</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Isi formulir, unggah foto, dan produk langsung tayang di katalog publik berkatpendingin.web.id — lengkap dengan JSON-LD Product untuk Google &amp; AI.
        </p>
      </header>

      {categories.length ? (
        <ProductForm
          mode="create"
          categories={categories.map((category) => ({ id: category.id, name: category.name, slug: category.slug }))}
          siteUrl={SITE_URL}
          action={createProductAction}
          initialValues={{
            name: '',
            slug: '',
            categoryId: '',
            brand: '',
            model: '',
            shortDesc: '',
            description: '',
            price: '0',
            originalPrice: '',
            unit: 'unit',
            minOrder: '1',
            visibility: 'listed',
            featured: false,
            isNew: true,
            images: [],
            specifications: [],
            seoTitle: '',
            seoDescription: '',
          }}
        />
      ) : (
        <section className="rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center">
          <h2 className="font-semibold">Belum ada kategori</h2>
          <p className="mt-1 text-sm text-muted-foreground">Buat kategori terlebih dahulu di menu Kategori, lalu kembali menambahkan produk.</p>
          <Link href="/admin/categories" className="mt-5 inline-flex h-10 items-center rounded-lg bg-teal-900 px-4 text-sm font-semibold text-white hover:bg-teal-800">Buka manajer kategori</Link>
        </section>
      )}
    </div>
  );
}
