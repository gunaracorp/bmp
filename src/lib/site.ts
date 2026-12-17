/**
 * SITE CONFIG — sumber kebenaran tunggal untuk identitas & URL situs.
 *
 * Domain kanonik: https://www.berkatpendingin.web.id
 *   • Non-www (berkatpendingin.web.id) di-redirect 308 ke www oleh hosting
 *     — SEMUA URL kanonik/sitemap/OG/JSON-LD WAJIB memakai bentuk www.
 *   • Bisa dioverride lewat env NEXT_PUBLIC_SITE_URL bila domain berubah.
 *
 * Riwayat bug: sebelumnya file-file memakai domain lama
 * berkatmandiripendingin.com (derived dari email) — menyebabkan canonical,
 * sitemap, robots, dan OG semuanya menunjuk domain yang salah sehingga
 * Google & AI tidak bisa mengaitkan konten dengan situs live.
 */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.berkatpendingin.web.id').replace(/\/+$/, '');

export const SITE_NAME = 'Berkat Mandiri Pendingin';
export const SITE_LEGAL_NAME = 'PT Berkat Mandiri Pendingin';
export const SITE_TAGLINE = 'Distributor HVAC Resmi Sejak 2010';
export const SITE_DESCRIPTION =
  'PT Berkat Mandiri Pendingin — distributor HVAC resmi sejak 2010 di Kawasan MM2100 Bekasi. Pusat AC, kompresor, refrigerant, spare part, chiller, VRV/VRF, dan sistem pendingin gedung terlengkap. Harga distributor, garansi resmi, kirim ke 34 provinsi Indonesia.';

/** Brand kompresor yang didistribusikan — dipakai untuk meta keywords & AI catalog. */
export const SITE_BRANDS = [
  'Copeland', 'Daikin', 'Panasonic', 'Mitsubishi', 'LG', 'Gree', 'Hitachi', 'Toshiba',
  'Samsung', 'Sanyo', 'Danfoss', 'Frascold', 'Bitzer', 'Fusheng', 'Tecumseh', 'Dorin',
  'Maneurop', 'Kulthorn', 'Refcomp', 'GMCC', 'Highly', 'Bristol', 'Carrier', 'Trane', 'York',
] as const;

/** Email bisnis tetap (domain email berbeda dari domain situs — disengaja). */
export const SITE_EMAIL = 'info@berkatmandiripendingin.com';
export const SITE_EMAIL_ALT = 'berkatmandiripendingin@gmail.com';

/** Bangun URL absolut dengan aman. */
export function siteUrl(path = '/'): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
