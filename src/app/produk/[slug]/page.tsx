import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, BadgeCheck, MessageCircle, PackageCheck, ShieldCheck, Truck } from 'lucide-react';
import { getProductDetails, getCatalogProductsByCategory } from '@/lib/cms-db';
import { Button } from '@/components/ui/button';
import { buildPriceInquiryUrl, isPricingPublic } from '@/lib/pricing';
import { SITE_URL, SITE_LEGAL_NAME } from '@/lib/site';
import { ProductQuoteButton } from '@/components/berkat/ProductQuoteButton';
import { WhatsAppLeadButton } from '@/components/berkat/WhatsAppLeadButton';

type RouteProps = { params: Promise<{ slug: string }> };
type ProductSpecs = Record<string, string>;

const specLabels: Record<string, string> = {
  family: 'Seri',
  compressor_type: 'Tipe kompresor',
  kompresor_type: 'Tipe kompresor',
  teknologi: 'Teknologi',
  technology: 'Teknologi',
  refrigerant: 'Refrigeran',
  power_supply: 'Catu daya',
  horsepower: 'Daya kuda',
  kapasitas: 'Kapasitas pendinginan',
  kapasitas_pk: 'Kapasitas (PK)',
  perpindahan_cm3_rev: 'Perpindahan (cm³/putaran)',
  cop: 'COP (efisiensi)',
  tegangan: 'Tegangan',
  oil: 'Oli kompresor',
  aplikasi: 'Aplikasi',
  garansi: 'Garansi',
  kemasan: 'Kondisi',
  displacement: 'Perpindahan volume',
  displacement_m3_h: 'Perpindahan (m³/jam)',
  silinder: 'Jumlah silinder',
  bore_stroke: 'Silinder × bore × langkah',
  berat: 'Bobot unit',
  tekanan_maks: 'Tekanan maksimum (LP/HP)',
  kecepatan: 'Rentang kecepatan kerja',
  sambungan: 'Sambungan / coupling',
  dimensi: 'Dimensi (P×L×T)',
  displacement_cm3_rev: 'Perpindahan (cm³/putaran)',
  application: 'Aplikasi',
  test_application: 'Aplikasi pengujian',
  test_standard: 'Standar pengujian',
  motor_type: 'Tipe motor',
  starting_torque: 'Torsi awal',
  regional_listing: 'Wilayah pada katalog',
  rotation: 'Rotasi',
  bare_part_numbers: 'Nomor suku cadang',
  kit: 'Kit',
};

function readSpecs(value: string | null | undefined): ProductSpecs {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as ProductSpecs
      : {};
  } catch {
    return {};
  }
}

function productMeta(product: NonNullable<Awaited<ReturnType<typeof getProductDetails>>>['product'], categoryLabel: string) {
  const specs = readSpecs(product.specifications);
  const identity = [product.brand, product.model].filter(Boolean).join(' ');
  const typeLabel = specs.kompresor_type || specs.compressor_type || 'Kompresor AC';
  const refrigerant = specs.refrigerant || '';
  const horsepower = specs.horsepower || '';
  // Override admin (BerkatCMS v2) — diisi dari editor produk, kolom "SEO hasil pencarian".
  const overriddenTitle = specs._seoTitle?.trim();
  const overriddenDescription = specs._seoDescription?.trim();
  const title = overriddenTitle
    || `Jual ${identity || product.name}${refrigerant ? ` ${refrigerant}` : ''} — ${typeLabel} Original`.replace(/\s+/g, ' ').trim();
  const description = overriddenDescription || [
    `${identity || product.name} ${typeLabel.toLowerCase()} original${refrigerant ? ` untuk refrigerant ${refrigerant}` : ''}${horsepower ? ` kapasitas ${horsepower} HP` : ''}, ready stock gudang MM2100 Bekasi.`,
    product.shortDesc ? `${product.shortDesc.slice(0, 140)}` : `Unit ${categoryLabel.toLowerCase()} dari distributor resmi.`,
    'Harga distributor via WhatsApp, garansi resmi, kirim ke 34 provinsi Indonesia.',
  ].join(' ').slice(0, 300);
  const keywords = [
    `jual ${typeLabel.toLowerCase()} ${product.brand?.toLowerCase() ?? ''}`.trim(),
    `kompresor ${product.brand?.toLowerCase() ?? ''} ${product.model?.toLowerCase() ?? ''}`.trim(),
    refrigerant ? `kompresor ac ${refrigerant.toLowerCase()}` : 'kompresor ac',
    horsepower ? `kompresor ${horsepower} hp ${product.brand?.toLowerCase() ?? ''}`.trim() : 'kompresor ac murah',
    `harga ${typeLabel.toLowerCase()} ${product.brand?.toLowerCase() ?? ''}`.trim(),
    'distributor kompresor indonesia',
    'berkat mandiri pendingin',
  ].filter(Boolean);
  return { title, description, keywords, typeLabel };
}

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getProductDetails(slug);
  if (!result?.product.inStock) return { title: 'Produk tidak ditemukan', robots: { index: false, follow: false } };

  const { title, description, keywords } = productMeta(result.product, result.category.name);
  const url = `${SITE_URL}/produk/${result.product.slug}`;
  const ogImageUrl = result.product.images
    ? (result.product.images.startsWith('/') ? `${SITE_URL}${result.product.images}` : result.product.images)
    : undefined;
  return {
    title,
    description,
    keywords,
    alternates: { canonical: `/produk/${result.product.slug}` },
    openGraph: {
      type: 'website',
      url,
      title,
      description,
      images: ogImageUrl ? [{ url: ogImageUrl, alt: result.product.name }] : undefined,
    },
    twitter: {
      card: ogImageUrl ? 'summary_large_image' : 'summary',
      title,
      description,
      images: ogImageUrl ? [ogImageUrl] : undefined,
    },
  };
}

export default async function ProductDetailPage({ params }: RouteProps) {
  const { slug } = await params;
  const result = await getProductDetails(slug);
  if (!result?.product.inStock) notFound();

  const { product, category } = result;
  const [relatedRaw] = await Promise.all([getCatalogProductsByCategory(category.slug)]);
  const related = relatedRaw
    .filter((row) => row.product.id !== product.id)
    .slice(0, 6);

  const specs = readSpecs(product.specifications);
  const gallery = (() => {
    try {
      const parsed: unknown = JSON.parse(specs._gallery || '[]');
      return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
    } catch {
      return [];
    }
  })();
  const sourceUrl = specs._sourceUrl;
  const sourceName = specs._sourceName || 'Katalog resmi produsen';
  const displaySpecs = Object.entries(specs).filter(([key, value]) => !key.startsWith('_') && typeof value === 'string');
  const { title, description, typeLabel } = productMeta(product, category.name);
  const canonicalUrl = `${SITE_URL}/produk/${product.slug}`;
  const pricingPublic = isPricingPublic();
  const priceInquiryUrl = buildPriceInquiryUrl({
    name: product.name,
    brand: product.brand,
    model: product.model,
    slug: product.slug,
    siteUrl: SITE_URL,
  });
  const quoteMessage = `Halo, saya ingin menanyakan harga dan ketersediaan ${product.brand || ''} ${product.model || product.name}. Mohon bantu cek kecocokan produk ini untuk kebutuhan saya.`;

  const hasDiscount = pricingPublic && Boolean(product.originalPrice && product.price > 0 && product.originalPrice > product.price);
  const discountPct = hasDiscount && product.originalPrice
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  const galleryUrls = [product.images, ...gallery].filter((url): url is string => Boolean(url))
    .map((url) => (url.startsWith('/') ? `${SITE_URL}${url}` : url));

  const productStructuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: product.name,
        sku: product.model || product.slug,
        mpn: product.model || undefined,
        model: product.model || undefined,
        brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
        category: `${category.name} > ${typeLabel}`,
        description: (product.description || product.shortDesc || product.name).slice(0, 900),
        image: galleryUrls.length ? galleryUrls : undefined,
        url: canonicalUrl,
        additionalProperty: displaySpecs.map(([name, value]) => ({
          '@type': 'PropertyValue',
          name: specLabels[name] || name.replaceAll('_', ' '),
          value,
        })),
        // Kebijakan harga via WhatsApp — tanpa offer numerik (tetap valid untuk Google)
        ...(pricingPublic && product.price > 0
          ? {
              offers: {
                '@type': 'Offer',
                url: canonicalUrl,
                priceCurrency: 'IDR',
                price: product.price,
                itemCondition: 'https://schema.org/NewCondition',
                availability: product.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
                seller: { '@type': 'Organization', name: SITE_LEGAL_NAME, url: SITE_URL },
                areaServed: 'ID',
                priceValidUntil: `${new Date().getFullYear() + 1}-12-31`,
              },
            }
          : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Beranda', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Katalog produk', item: `${SITE_URL}/produk` },
          { '@type': 'ListItem', position: 3, name: category.name, item: `${SITE_URL}/produk/kategori/${category.slug}` },
          { '@type': 'ListItem', position: 4, name: product.model || product.name, item: canonicalUrl },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: `Berapa harga ${typeLabel.toLowerCase()} ${product.brand || ''} ${product.model || ''}?`.replace(/\s+/g, ' ').trim(),
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Harga ${product.name} diinformasikan langsung melalui WhatsApp tim sales PT Berkat Mandiri Pendingin (0813-5000-3423) sesuai kebutuhan, jumlah, dan lokasi proyek Anda — tanpa menampilkan harga pasaran di website. Penawaran spesial tersedia untuk kontraktor dan pembelian volume.`,
            },
          },
          {
            '@type': 'Question',
            name: `Apakah ${product.brand || 'kompresor ini'} ready stock dan bisa dikirim ke seluruh Indonesia?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Ya, unit tersedia di gudang Kawasan Industri MM2100, Bekasi, dan dikirim ke 34 provinsi Indonesia dengan packing aman berdasarkan standar logistik HVAC.',
            },
          },
          {
            '@type': 'Question',
            name: `Kompresor ini cocok untuk aplikasi apa saja?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `${product.name} dengan refrigerant ${specs.refrigerant || 'standar industri'} direkomendasikan untuk ${specs.aplikasi || 'sistem pendingin komersial dan industri'}. Konsultasikan kapasitas dan kelistrikan Anda ke tim teknis kami secara gratis.`,
            },
          },
        ],
      },
    ],
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:py-14">
      <div className="mx-auto flex max-w-6xl flex-col gap-7">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <Link href="/" className="inline-flex items-center gap-2 transition hover:text-teal-800">
            <ArrowLeft aria-hidden="true" className="size-4" /> Katalog
          </Link>
          <span aria-hidden="true">/</span>
          <Link href={`/produk/kategori/${category.slug}`} className="transition hover:text-teal-800">{category.name}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="max-w-[14rem] truncate font-medium text-slate-900">{product.model || product.name}</span>
        </nav>

        <section className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <div className="flex flex-col gap-4 bg-white p-6 sm:p-10">
            <div className="flex min-h-72 items-center justify-center sm:min-h-[28rem]">
              {product.images ? (
                <Image src={product.images} alt={`${product.name} — ${typeLabel} original ready stock`} width={900} height={900} priority sizes="(min-width: 1024px) 45vw, 100vw" className="h-auto max-h-[28rem] w-auto max-w-full object-contain" />
              ) : (
                <div className="flex aspect-square w-full items-center justify-center rounded-2xl bg-slate-100 text-slate-500">Foto model belum tersedia</div>
              )}
            </div>
            {gallery.length ? (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                {gallery.map((url, index) => (
                   
                  <img key={`${url}-${index}`} src={url} alt={`${product.name} — foto galeri ${index + 1}`} loading="lazy" className="aspect-square w-full rounded-lg border border-slate-200 object-contain" />
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex flex-col gap-6 border-t border-slate-200 p-6 sm:p-9 lg:border-l lg:border-t-0">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-800">{product.brand || 'Kompresor'} · {category.name}</p>
              <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{product.name}</h1>
              <p className="mt-3 text-sm leading-6 text-slate-600">{product.description || product.shortDesc}</p>
            </div>

            {!pricingPublic ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-sm font-semibold text-emerald-900">Harga diinformasikan langsung via WhatsApp</p>
                <p className="mt-1 text-sm leading-5 text-emerald-800">
                  Kami tidak menampilkan harga di website — setiap penawaran dihitung sesuai kebutuhan, jumlah, dan lokasi proyek Anda. Klik tombol WhatsApp di bawah untuk harga terbaik hari ini.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-teal-100 bg-teal-50 p-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-2xl font-bold text-teal-950">{product.price > 0 ? `Rp ${product.price.toLocaleString('id-ID')}` : 'Harga melalui penawaran'}</span>
                  {hasDiscount && (
                    <>
                      <span className="text-sm text-slate-500 line-through">Rp {product.originalPrice!.toLocaleString('id-ID')}</span>
                      <span className="rounded-full bg-teal-900 px-2 py-0.5 text-xs font-semibold text-white">Hemat {discountPct}%</span>
                    </>
                  )}
                </div>
                <p className="mt-1 text-sm leading-5 text-teal-900">Harga distributor spesial untuk kontraktor & volume besar. Konfirmasikan stok, kelistrikan, dan kecocokan aplikasi kepada tim sebelum pemesanan.</p>
              </div>
            )}

            <ul className="grid grid-cols-1 gap-2 text-sm text-slate-700 sm:grid-cols-2">
              <li className="flex items-center gap-2"><BadgeCheck aria-hidden="true" className="size-4 text-teal-700" /> 100% Original Distributor Resmi</li>
              <li className="flex items-center gap-2"><ShieldCheck aria-hidden="true" className="size-4 text-teal-700" /> Garansi resmi 1 tahun</li>
              <li className="flex items-center gap-2"><PackageCheck aria-hidden="true" className="size-4 text-teal-700" /> Ready stock MM2100 Bekasi</li>
              <li className="flex items-center gap-2"><Truck aria-hidden="true" className="size-4 text-teal-700" /> Kirim ke 34 provinsi Indonesia</li>
            </ul>

            <div>
              <h2 className="text-sm font-semibold">Spesifikasi katalog</h2>
              <dl className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200">
                {displaySpecs.map(([key, value]) => (
                  <div key={key} className="grid grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)] gap-4 px-4 py-3 text-sm even:bg-slate-50">
                    <dt className="text-slate-600">{specLabels[key] || key.replaceAll('_', ' ')}</dt>
                    <dd className="break-words font-medium text-slate-900">{value}</dd>
                  </div>
                ))}
                {!displaySpecs.length && product.model && (
                  <div className="grid grid-cols-2 gap-4 px-4 py-3 text-sm"><dt className="text-slate-600">Model</dt><dd className="font-medium">{product.model}</dd></div>
                )}
              </dl>
            </div>

            {sourceUrl && (
              <p className="text-xs leading-5 text-slate-600">
                Referensi teknis: <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-teal-800 underline underline-offset-2">{sourceName}<ArrowUpRight aria-hidden="true" className="ml-1 inline size-3.5" /></a>. Spesifikasi dan foto mengacu pada katalog produsen; ketersediaan di Indonesia perlu dikonfirmasi.
              </p>
            )}

            <div className="mt-auto flex flex-col gap-3 sm:flex-row">
              <Button asChild className="h-12 flex-1 bg-emerald-600 text-white hover:bg-emerald-700">
                <a href={priceInquiryUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle data-icon="inline-start" /> Tanya Harga via WhatsApp
                </a>
              </Button>
              <Button asChild variant="outline" className="h-12 border-slate-300">
                <Link href="/#produk">Kembali ke katalog</Link>
              </Button>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-row">
              <ProductQuoteButton
                productId={product.id}
                name={product.name}
                slug={product.slug}
                brand={product.brand}
                price={product.price}
                image={product.images || null}
                category={category.name}
              />
              <WhatsAppLeadButton
                variant="primary"
                source="product"
                productId={product.id}
                productName={product.name}
                label="Tanya sales"
                className="h-12 flex-1"
              />
            </div>
          </div>
        </section>

        <section aria-labelledby="tentang-produk" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 id="tentang-produk" className="text-lg font-semibold text-slate-900">Tentang {product.name}</h2>
          <div className="mt-4 space-y-4 text-sm leading-6 text-slate-700">
            <p>
              <strong>{product.name}</strong> adalah {typeLabel.toLowerCase()} lini {product.brand || 'HVAC'} yang bekerja dengan refrigerant {specs.refrigerant || 'standar industri'}{specs.horsepower ? ` pada kapasitas sekitar ${specs.horsepower} HP` : ''}.{specs.teknologi ? ` Model ini memakai teknologi ${specs.teknologi.toLowerCase()}` : ''} dan umum dipasang pada {specs.aplikasi ? specs.aplikasi.toLowerCase() : `sistem ${category.name.toLowerCase()}`} untuk kebutuhan pendinginan komersial maupun industri.
            </p>
            <p>
              Sebagai distributor resmi sejak 2010, PT Berkat Mandiri Pendingin menyediakan {product.brand || 'unit ini'} dalam kondisi baru dan original langsung dari prinsipal{specs.garansi ? `, dilengkapi ${specs.garansi.toLowerCase()}` : ' dengan garansi resmi'}. Unit tersimpan di gudang Kawasan Industri MM2100 Bekasi sehingga siap dikirim ke 34 provinsi Indonesia dengan packing aman standar logistik HVAC.
            </p>
            <p>
              Tim teknis kami siap membantu memastikan kecocokan model ini dengan kapasitas, refrigerant, dan catu daya sistem Anda{specs.cop ? ` — termasuk menghitung efisiensi (COP ${specs.cop}) terhadap target energi bangunan` : ''}. Konsultasi teknis dan penawaran harga distributor dilayani sepenuhnya gratis melalui WhatsApp sebelum Anda memutuskan pemesanan.
            </p>
          </div>
        </section>

        <section aria-labelledby="faq-produk" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 id="faq-produk" className="text-lg font-semibold text-slate-900">Pertanyaan umum tentang {product.model || product.name}</h2>
          <div className="mt-4 space-y-5 text-sm leading-6 text-slate-700">
            <div>
              <h3 className="font-semibold text-slate-900">Berapa harga {typeLabel.toLowerCase()} {product.brand || ''} {product.model || ''}?</h3>
              <p className="mt-1">Harga {product.name} diinformasikan langsung melalui WhatsApp tim sales PT Berkat Mandiri Pendingin (0813-5000-3423) sesuai kebutuhan, jumlah, dan lokasi proyek Anda — tanpa menampilkan harga pasaran di website. Penawaran spesial tersedia untuk kontraktor dan pembelian volume.</p>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">Apakah {product.brand || 'kompresor ini'} ready stock dan bisa dikirim ke seluruh Indonesia?</h3>
              <p className="mt-1">Ya, unit tersedia di gudang Kawasan Industri MM2100, Bekasi, dan dikirim ke 34 provinsi Indonesia dengan packing aman berdasarkan standar logistik HVAC.</p>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">Kompresor ini cocok untuk aplikasi apa saja?</h3>
              <p className="mt-1">{product.name} dengan refrigerant {specs.refrigerant || 'standar industri'} direkomendasikan untuk {specs.aplikasi || 'sistem pendingin komersial dan industri'}. Konsultasikan kapasitas dan kelistrikan Anda ke tim teknis kami secara gratis.</p>
            </div>
          </div>
        </section>

        {related.length > 0 && (
          <section aria-labelledby="related-products" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="related-products" className="text-lg font-semibold text-slate-900">Produk {category.name} lainnya</h2>
                <p className="mt-1 text-sm text-slate-600">Pilihan populer dari kategori yang sama — stok gudang Bekasi.</p>
              </div>
              <Link href={`/produk/kategori/${category.slug}`} className="text-sm font-semibold text-teal-800 hover:underline">
                Lihat semua {category.name} →
              </Link>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {related.map(({ product: item }) => (
                <Link
                  key={item.id}
                  href={`/produk/${item.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 transition hover:border-teal-300 hover:shadow-md"
                >
                  <div className="flex aspect-square items-center justify-center bg-slate-50 p-3">
                    {item.images ? (
                      <img src={item.images} alt={`${item.name} harga distributor`} className="max-h-28 w-full object-contain transition group-hover:scale-105" loading="lazy" />
                    ) : (
                      <span className="text-xs text-slate-400">Tanpa foto</span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-1 border-t border-slate-100 p-3">
                    <p className="line-clamp-2 text-xs font-medium leading-4 text-slate-800">{item.name}</p>
                    <p className="mt-auto text-xs font-semibold text-emerald-700">Tanya Harga via WhatsApp</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <h2 className="sr-only">{title}</h2>
        <p className="sr-only">{description}</p>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productStructuredData).replace(/</g, '\\u003c') }} />
    </main>
  );
}
