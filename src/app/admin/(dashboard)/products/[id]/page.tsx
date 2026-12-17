import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Copy, ExternalLink, TriangleAlert } from 'lucide-react';
import { deleteProductAction, duplicateProductAction, updateProductFullAction } from '@/app/admin/product-actions';
import { ProductForm, type ProductFormValues } from '@/components/admin/product-form';
import { Button } from '@/components/ui/button';
import { getCategoryList, getAdminProduct } from '@/lib/cms-db';
import { SITE_URL } from '@/lib/site';

export const metadata = { title: 'Editor produk', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string }> };
type ProductSpecs = Record<string, string>;

function readSpecs(value: string | null): ProductSpecs {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as ProductSpecs : {};
  } catch {
    return {};
  }
}

function readGallery(specs: ProductSpecs): string[] {
  if (!specs._gallery) return [];
  try {
    const parsed: unknown = JSON.parse(specs._gallery);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export default async function AdminProductEditorPage({ params, searchParams }: PageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [product, categories] = await Promise.all([getAdminProduct(id), getCategoryList()]);
  if (!product) notFound();

  const specs = readSpecs(product.specifications);
  const sourceUrl = specs._sourceUrl;
  const sourceName = specs._sourceName || 'Sumber data produk';
  const gallery = readGallery(specs);

  const initialValues: ProductFormValues = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    categoryId: product.categoryId,
    brand: product.brand ?? '',
    model: product.model ?? '',
    shortDesc: product.shortDesc ?? '',
    description: product.description ?? '',
    price: String(product.price ?? 0),
    originalPrice: product.originalPrice ? String(product.originalPrice) : '',
    unit: product.unit ?? 'unit',
    minOrder: String(product.minOrder ?? 1),
    visibility: product.inStock ? 'listed' : 'hidden',
    featured: product.isFeatured,
    isNew: product.isNew,
    images: [product.images, ...gallery].filter((url): url is string => Boolean(url)),
    specifications: Object.entries(specs)
      .filter(([key, value]) => !key.startsWith('_') && typeof value === 'string')
      .map(([key, value]) => ({ key, value })),
    seoTitle: specs._seoTitle ?? '',
    seoDescription: specs._seoDescription ?? '',
  };

  const savedMessages: Record<string, string> = {
    created: 'Produk baru berhasil dipublikasikan ke katalog.',
    duplicated: 'Salinan produk dibuat dan disembunyikan. Periksa data lalu tayangkan saat siap.',
  };
  const savedNotice = query.saved ? savedMessages[query.saved] ?? 'Produk berhasil diperbarui.' : null;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <Link href="/admin/products" className="inline-flex w-fit items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-teal-800">
        <ArrowLeft aria-hidden="true" className="size-4" /> Kembali ke katalog
      </Link>
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Editor produk</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{product.model || product.name}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{product.viewCount.toLocaleString('id-ID')} kali dilihat · Harga 0 menampilkan tombol permintaan penawaran.</p>
      </header>

      {query.error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">Perubahan belum tersimpan. Periksa nilai harga, deskripsi, dan URL foto.</p> : null}
      {savedNotice ? <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{savedNotice}</p> : null}

      <ProductForm
        mode="edit"
        categories={categories.map((category) => ({ id: category.id, name: category.name, slug: category.slug }))}
        siteUrl={SITE_URL}
        action={updateProductFullAction}
        initialValues={initialValues}
      />

      {sourceUrl ? (
        <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h2 className="text-sm font-semibold">Data sumber katalog</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">Atribut sumber asli dipertahankan otomatis saat Anda menyimpan perubahan harga atau konten.</p>
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-teal-800 underline underline-offset-2">
            {sourceName}<ExternalLink aria-hidden="true" className="size-3.5" />
          </a>
        </section>
      ) : null}

      <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-900"><TriangleAlert aria-hidden="true" className="size-4" /> Zona tindakan cepat</h2>
        <p className="mt-1 text-sm text-amber-900/80">Duplikat cocok untuk menambah varian model. Menghapus produk menghilangkannya dari katalog, sitemap, dan pencarian secara permanen.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <form action={duplicateProductAction}>
            <input type="hidden" name="id" value={product.id} />
            <Button type="submit" variant="outline" className="gap-2 border-amber-300 bg-white text-amber-900 hover:bg-amber-100">
              <Copy aria-hidden="true" className="size-4" /> Duplikat produk
            </Button>
          </form>
          <form action={deleteProductAction}>
            <input type="hidden" name="id" value={product.id} />
            <Button type="submit" variant="outline" className="gap-2 border-red-300 bg-white text-red-700 hover:bg-red-50">
              <TriangleAlert aria-hidden="true" className="size-4" /> Hapus permanen
            </Button>
          </form>
          <Link href={`/produk/${product.slug}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-teal-800">
            Lihat halaman publik <ExternalLink aria-hidden="true" className="size-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
