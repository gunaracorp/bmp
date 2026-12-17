import { getAdminUser, getSessionUser } from '@/lib/auth';
import { getAllProductsForExport } from '@/lib/cms-db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * BERKATCMS v2 — Ekspor CSV seluruh produk.
 *
 * GET /api/admin/products/export          → CSV lengkap (admin login)
 * GET /api/admin/products/export?template → template impor kosong
 *
 * Kolom identik dengan template impor sehingga ekspor → edit → impor kembali
 * berjalan tanpa penyesuaian (round-trip).
 */

const CSV_HEADERS = [
  'name', 'slug', 'category_slug', 'brand', 'model', 'price', 'original_price',
  'short_desc', 'description', 'specifications', 'images', 'in_stock',
  'is_featured', 'is_new', 'min_order', 'unit',
];

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const isTemplate = url.searchParams.get('template') !== null;

  const user = await getAdminUser().catch(() => null)
    ?? await getSessionUser().catch(() => null);
  if (!user) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }

  const lines: string[] = [CSV_HEADERS.join(',')];

  if (isTemplate) {
    lines.push('"Contoh AC Split 1 PK Inverter","contoh-ac-split-1pk","split-ac","Daikin","FTKC25",3500000,4200000,"AC split hemat listrik 1 PK inverter","Deskripsi lengkap minimal 20 karakter untuk halaman produk.","{\"refrigerant\":\"R32\",\"horsepower\":\"1 PK\"}","https://example.com/foto.webp",true,true,true,1,unit');
    lines.push('"Contoh Kompresor Scroll 5 HP","contoh-kompresor-scroll-5hp","kompresor","Copeland","ZR94KCE",0,0,"Kompresor scroll 5 HP R410A","Isi deskripsi produk di sini minimal 20 karakter.","{\"refrigerant\":\"R410A\",\"horsepower\":\"5 HP\"}","",true,false,false,1,unit');
  } else {
    const rows = await getAllProductsForExport();
    for (const row of rows) {
      lines.push([
        row.name,
        row.slug,
        row.categorySlug ?? '',
        row.brand ?? '',
        row.model ?? '',
        row.price,
        row.originalPrice ?? '',
        row.shortDesc ?? '',
        row.description ?? '',
        row.specifications ?? '',
        row.images ?? '',
        row.inStock,
        row.isFeatured,
        row.isNew,
        row.minOrder,
        row.unit,
      ].map(csvCell).join(','));
    }
  }

  const fileName = isTemplate ? 'template-impor-produk-berkatcms.csv' : `produk-berkatcms-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response(`\uFEFF${lines.join('\n')}`, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${fileName}"`,
      'cache-control': 'no-store',
    },
  });
}
