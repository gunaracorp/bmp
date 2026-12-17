import type { Metadata } from 'next';
import { PageClient } from '@/components/berkat/PageClient';
import {
  getApprovedTestimonials,
  getCategoryProductCounts,
  getHomepageCatalogPreview,
  getPublicFeaturedProducts,
  getSiteSeoSettings,
} from '@/lib/cms-db';
import { CS_CONTACTS } from '@/lib/cs-contacts';
import { SITE_URL, SITE_LEGAL_NAME, siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSeoSettings().catch(() => null);
  const title = settings?.siteTitle ?? 'Berkat Mandiri Pendingin';
  const description = settings?.siteDescription ?? 'Distributor HVAC resmi sejak 2010 di Kawasan MM2100 Bekasi.';
  return {
    title,
    description,
    alternates: { canonical: '/' },
    openGraph: {
      type: 'website',
      url: '/',
      siteName: title,
      locale: 'id_ID',
      title,
      description,
      images: [{ url: '/images/og-default.jpg', width: 1200, height: 630, alt: 'Sistem pendingin HVAC modern — PT Berkat Mandiri Pendingin' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/images/og-default.jpg'] },
  };
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': ['Organization', 'LocalBusiness'],
      '@id': `${SITE_URL}/#organization`,
      name: SITE_LEGAL_NAME,
      alternateName: 'Berkat Mandiri Pendingin',
      url: SITE_URL,
      logo: siteUrl('/images/logo.svg'),
      image: siteUrl('/images/hero/hero-1.png'),
      description: 'Distributor HVAC resmi sejak 2010 — pusat penjualan AC, kompresor, refrigerant, spare part, chiller, dan sistem pendingin gedung terlengkap di Indonesia.',
      foundingDate: '2010',
      email: 'berkatmandiripendingin@gmail.com',
      telephone: '+62-21-2268-2617',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Kawasan Industri MM2100',
        addressLocality: 'Bekasi',
        addressRegion: 'Jawa Barat',
        addressCountry: 'ID',
      },
      contactPoint: [
        {
          '@type': 'ContactPoint',
          telephone: '+62-813-5000-3423',
          contactType: 'sales',
          areaServed: 'ID',
          availableLanguage: ['id'],
        },
        ...CS_CONTACTS.map((cs) => ({
          '@type': 'ContactPoint',
          telephone: cs.waDisplay.replace(' ', '-'),
          contactType: 'customer support',
          name: cs.name,
          areaServed: 'ID',
          availableLanguage: ['id'],
        })),
      ],
      areaServed: { '@type': 'Country', name: 'Indonesia' },
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: 'Berkat Mandiri Pendingin',
      inLanguage: 'id-ID',
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
  ],
};

export default async function HomePage() {
  const [categoryRows, featuredRows, catalogRows, testimonials] = await Promise.all([
    getCategoryProductCounts(),
    getPublicFeaturedProducts(),
    getHomepageCatalogPreview(),
    getApprovedTestimonials(),
  ]);

  const categories = categoryRows.map(({ category, count }) => ({
    ...category,
    _count: { products: Number(count) },
  }));
  const featuredProducts = featuredRows.map(({ product, category }) => ({ ...product, category }));
  const allProducts = catalogRows.map(({ product, category }) => ({ ...product, category }));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageClient categories={categories} featuredProducts={featuredProducts} allProducts={allProducts} testimonials={testimonials} />
    </>
  );
}
