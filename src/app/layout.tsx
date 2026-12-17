import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { Toaster } from 'sonner';
import { CS_CONTACTS } from '@/lib/cs-contacts';
import {
  SITE_URL, SITE_NAME, SITE_LEGAL_NAME, SITE_TAGLINE, SITE_DESCRIPTION,
  SITE_EMAIL_ALT, SITE_BRANDS, siteUrl,
} from '@/lib/site';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

const OG_IMAGE = '/images/og-default.jpg';

// Kode verifikasi Search Console / Bing / Yandex — opsional via env,
// set NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION (atau BING/YANDEX) di hosting.
const verifications = Object.entries({
  'google-site-verification': process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  'msvalidate.01': process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION,
  'yandex-verification': process.env.NEXT_PUBLIC_YANDEX_SITE_VERIFICATION,
}).filter(([, v]) => Boolean(v)) as Array<[string, string]>;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} | Pusat AC, Kompresor, Refrigerant & Spare Part Terlengkap di Indonesia`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    'berkat pendingin', 'berkat mandiri pendingin', 'kompresor ac', 'jual kompresor ac',
    'distributor kompresor', 'distributor hvac indonesia', 'kompresor bitzer',
    'kompresor copeland', 'kompresor daikin', 'spare part pendingin', 'refrigerant',
    'chiller', 'vrv', 'vrf', 'ac komersial', 'kompresor bekasi', 'hvac indonesia',
    'kompresor original', 'kompresor ready stock', 'b2b hvac',
  ],
  authors: [{ name: SITE_LEGAL_NAME, url: SITE_URL }],
  creator: 'PT Digital Bisnis Manajemen',
  publisher: SITE_LEGAL_NAME,
  category: 'business',
  formatDetection: { telephone: true, email: true, address: true },
  alternates: { canonical: '/' },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    url: '/',
    siteName: SITE_NAME,
    title: `${SITE_NAME} | ${SITE_TAGLINE}`,
    description: 'Pusat penjualan AC, kompresor, refrigerant, spare part, dan sistem pendingin gedung terlengkap di Indonesia — 500+ varian kompresor ready stock.',
    images: [{
      url: OG_IMAGE,
      width: 1200,
      height: 630,
      alt: `${SITE_NAME} — Distributor HVAC resmi sejak 2010, katalog kompresor terlengkap Indonesia`,
    }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NAME} | ${SITE_TAGLINE}`,
    description: 'Pusat penjualan AC, kompresor, refrigerant, spare part, dan sistem pendingin gedung terlengkap di Indonesia.',
    images: [OG_IMAGE],
  },
  icons: { icon: '/images/logo.svg', apple: '/images/logo.svg' },
  manifest: '/site.webmanifest',
  ...(verifications.length ? { verification: Object.fromEntries(verifications) } : {}),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const siteStructuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'HVACBusiness',
        '@id': `${SITE_URL}/#organization`,
        name: SITE_LEGAL_NAME,
        alternateName: [SITE_NAME, 'BMP', 'Berkat Pendingin'],
        url: SITE_URL,
        logo: siteUrl('/images/logo.svg'),
        image: siteUrl(OG_IMAGE),
        description: 'Distributor HVAC resmi sejak 2010 — pusat AC, kompresor, refrigerant, spare part, chiller, dan sistem pendingin gedung terlengkap di Indonesia.',
        foundingDate: '2010',
        telephone: '+62-813-5000-3423',
        email: SITE_EMAIL_ALT,
        priceRange: 'Rp',
        currenciesAccepted: 'IDR',
        paymentAccepted: 'Bank Transfer, Invoice',
        knowsAbout: [
          'Kompresor AC', 'Sistem HVAC', 'Chiller', 'VRV/VRF', 'Refrigerant', 'Spare part pendingin',
          ...SITE_BRANDS.map((b) => `Kompresor ${b}`),
        ],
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
            telephone: cs.waDisplay.replace(/[\s-]/g, ''),
            contactType: 'customer support',
            name: cs.name,
            areaServed: 'ID',
            availableLanguage: ['id'],
          })),
        ],
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Bekasi',
          addressRegion: 'Jawa Barat',
          addressCountry: 'ID',
        },
        openingHoursSpecification: {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
          opens: '08:00',
          closes: '17:00',
        },
        areaServed: { '@type': 'Country', name: 'Indonesia' },
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        publisher: { '@id': `${SITE_URL}/#organization` },
        inLanguage: 'id-ID',
        potentialAction: {
          '@type': 'SearchAction',
          target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/produk?q={search_term_string}` },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };
  return (
    <html lang="id" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster richColors position="top-right" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteStructuredData).replace(/</g, '\\u003c') }} />
      </body>
    </html>
  );
}
