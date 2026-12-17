'use server';

/**
 * BERKATCMS v2 — Server actions katalog penuh:
 * create/update/delete/duplicate produk, kategori CRUD, dan impor CSV massal.
 *
 * Semua action memerlukan sesi admin (getAdminUser), menulis jurnal aktivitas
 * (audit trail), dan me-revalidate halaman publik yang terdampak + sitemap.
 */
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getAdminUser } from '@/lib/auth';
import {
  categorySlugExists,
  deleteCategoryById,
  deleteProductById,
  getAdminCategory,
  getAdminProduct,
  getCategoryList,
  getCategoryProductCounts,
  insertCategoryRow,
  insertProductRow,
  productSlugExists,
  recordActivity,
  updateCategoryById,
  updateProductById,
} from '@/lib/cms-db';

export type ProductActionState = { error?: string; notice?: string };
export type CsvImportState = { error?: string; created?: number; updated?: number; failedRows?: string[] };

/* ───────────────────────── helpers bersama ───────────────────────── */

function asText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function toSlug(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function isValidHttpsUrl(value: string) {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Gabungkan spesifikasi baru dengan yang lama tanpa menghapus kunci sumber (_source*). */
function mergeSpecifications(previousJson: string | null, incomingJson: string) {
  const previous = safeParseObject(previousJson);
  const incoming = safeParseObject(incomingJson);
  const merged: Record<string, string> = {};
  // Pertahankan kunci sistem lama (berawalan underscore) yang tidak diedit form.
  for (const [key, value] of Object.entries(previous)) {
    if (key.startsWith('_') && !(key === '_gallery' || key === '_seoTitle' || key === '_seoDescription')) {
      merged[key] = String(value);
    }
  }
  for (const [key, value] of Object.entries(incoming)) {
    if (key.length > 0 && key.length <= 80 && value !== '') {
      merged[key] = String(value).slice(0, 400);
    }
  }
  return Object.keys(merged).length ? JSON.stringify(merged) : null;
}

function safeParseObject(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function parsePrice(formData: FormData, key: string): { value: number } | { error: string } {
  const raw = asText(formData, key);
  if (!raw) return { value: 0 };
  if (!/^\d{1,13}$/.test(raw)) return { error: `Nilai ${key === 'price' ? 'harga' : 'harga sebelum diskon'} harus angka rupiah tanpa titik/koma.` };
  const price = Number(raw);
  if (!Number.isSafeInteger(price) || price < 0 || price > 1_000_000_000_000) return { error: 'Nilai harga di luar rentang yang diizinkan.' };
  return { value: price };
}

function parseIntBounded(formData: FormData, key: string, max: number): { value: number } | { error: string } {
  const raw = asText(formData, key) || '1';
  if (!/^\d{1,6}$/.test(raw)) return { error: `Nilai ${key === 'minOrder' ? 'pesanan minimum' : key} harus angka.` };
  const parsed = Number(raw);
  if (parsed < 1 || parsed > max) return { error: `Nilai ${key === 'minOrder' ? 'pesanan minimum' : key} harus 1–${max}.` };
  return { value: parsed };
}

/** URL gambar valid: HTTPS penuh, atau path relatif hasil upload lokal (/uploads/…). */
function isValidImageUrl(value: string) {
  if (value.startsWith('https://')) {
    try {
      new URL(value);
      return true;
    } catch {
      return false;
    }
  }
  return value.startsWith('/') && !value.startsWith('//') && value.length <= 2048;
}

/** Daftar gambar: baris pertama = foto utama (kolom products.images), sisanya galeri (_gallery). */
function extractImages(formData: FormData): { primary: string | null; gallery: string[] } | { error: string } {
  const rawList = asText(formData, 'imagesList');
  const urls = rawList.split(/[\n,]+/).map((url) => url.trim()).filter(Boolean);
  if (urls.length > 12) return { error: 'Maksimal 12 foto per produk.' };
  for (const url of urls) {
    if (!isValidImageUrl(url)) return { error: 'Semua URL foto harus HTTPS atau path upload yang valid.' };
  }
  return { primary: urls[0] ?? null, gallery: urls.slice(1) };
}

function revalidateCatalogPublic(slug: string, categorySlug?: string) {
  revalidatePath('/');
  revalidatePath('/produk');
  revalidatePath('/sitemap.xml');
  if (slug) revalidatePath(`/produk/${slug}`);
  if (categorySlug) revalidatePath(`/produk/kategori/${categorySlug}`);
}

async function requireCategory(formData: FormData) {
  const categoryId = asText(formData, 'categoryId');
  if (!categoryId) return null;
  const list = await getCategoryList();
  return list.find((category) => category.id === categoryId) ?? null;
}

/* ─────────────────────────── produk ─────────────────────────── */

export async function createProductAction(
  _previousState: ProductActionState,
  formData: FormData,
): Promise<ProductActionState> {
  const user = await getAdminUser();
  if (!user) return { error: 'Sesi admin berakhir. Silakan masuk kembali.' };

  const name = asText(formData, 'name').slice(0, 180);
  const requestedSlug = asText(formData, 'slug') || name;
  const slug = toSlug(requestedSlug);
  const shortDesc = asText(formData, 'shortDesc').slice(0, 320);
  const description = asText(formData, 'description').slice(0, 8000);
  const brand = asText(formData, 'brand').slice(0, 80) || null;
  const model = asText(formData, 'model').slice(0, 120) || null;
  const unit = asText(formData, 'unit').slice(0, 40) || 'unit';
  const visibility = asText(formData, 'visibility');
  const featured = asText(formData, 'featured') === 'yes';
  const isNew = asText(formData, 'isNew') === 'yes';
  const seoTitle = asText(formData, 'seoTitle').slice(0, 70);
  const seoDescription = asText(formData, 'seoDescription').slice(0, 170);
  const rawSpecifications = asText(formData, 'specifications');

  const category = await requireCategory(formData);
  if (!category) return { error: 'Pilih kategori produk terlebih dahulu.' };
  if (name.length < 5) return { error: 'Nama produk minimal 5 karakter.' };
  if (slug.length < 3) return { error: 'Slug URL minimal 3 karakter.' };
  if (description.length < 20) return { error: 'Deskripsi produk minimal 20 karakter.' };
  if (!['listed', 'hidden'].includes(visibility)) return { error: 'Pilih visibilitas katalog.' };

  const price = parsePrice(formData, 'price');
  if ('error' in price) return { error: price.error };
  const originalPrice = parsePrice(formData, 'originalPrice');
  if ('error' in originalPrice) return { error: originalPrice.error };
  if (originalPrice.value > 0 && originalPrice.value <= price.value) {
    return { error: 'Harga sebelum diskon harus lebih besar dari harga sekarang (atau dikosongkan).' };
  }
  const minOrder = parseIntBounded(formData, 'minOrder', 100_000);
  if ('error' in minOrder) return { error: minOrder.error };

  const images = extractImages(formData);
  if ('error' in images) return { error: images.error };

  if (await productSlugExists(slug)) {
    return { error: `Slug "${slug}" sudah dipakai produk lain. Ubah slug agar unik.` };
  }
  if (rawSpecifications && !safeParseObject(rawSpecifications) && rawSpecifications !== '{}') {
    return { error: 'Format spesifikasi tidak valid (harus JSON objek).' };
  }

  const specifications = buildSpecificationsJson(rawSpecifications, images.gallery, seoTitle, seoDescription);
  const now = new Date();
  const id = randomUUID();

  try {
    await insertProductRow({
      id,
      name,
      slug,
      description,
      shortDesc: shortDesc || null,
      price: price.value,
      originalPrice: originalPrice.value > 0 ? originalPrice.value : null,
      categoryId: category.id,
      brand,
      model,
      specifications,
      images: images.primary,
      inStock: visibility === 'listed',
      isFeatured: featured,
      isNew,
      minOrder: minOrder.value,
      unit,
      viewCount: 0,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    console.error('[v0] createProductAction failed', error);
    return { error: 'Produk belum tersimpan karena kesalahan database. Coba lagi.' };
  }

  await recordActivity({
    actorEmail: user.email, actorName: user.name,
    action: 'create', entityType: 'product', entityId: id,
    entityLabel: name, detail: `Kategori ${category.name} · harga ${price.value}`,
  });
  revalidateCatalogPublic(slug, category.slug);
  revalidatePath('/admin/products');
  redirect(`/admin/products/${encodeURIComponent(id)}?saved=created`);
}

export async function updateProductFullAction(
  _previousState: ProductActionState,
  formData: FormData,
): Promise<ProductActionState> {
  const user = await getAdminUser();
  if (!user) return { error: 'Sesi admin berakhir. Silakan masuk kembali.' };

  const id = asText(formData, 'id');
  if (!id || id.length > 120) return { error: 'Produk tidak ditemukan.' };
  const previous = await getAdminProduct(id);
  if (!previous) return { error: 'Produk tidak ditemukan.' };

  const name = asText(formData, 'name').slice(0, 180);
  const slug = toSlug(asText(formData, 'slug') || name);
  const shortDesc = asText(formData, 'shortDesc').slice(0, 320);
  const description = asText(formData, 'description').slice(0, 8000);
  const brand = asText(formData, 'brand').slice(0, 80) || null;
  const model = asText(formData, 'model').slice(0, 120) || null;
  const unit = asText(formData, 'unit').slice(0, 40) || 'unit';
  const visibility = asText(formData, 'visibility');
  const featured = asText(formData, 'featured') === 'yes';
  const isNew = asText(formData, 'isNew') === 'yes';
  const seoTitle = asText(formData, 'seoTitle').slice(0, 70);
  const seoDescription = asText(formData, 'seoDescription').slice(0, 170);
  const rawSpecifications = asText(formData, 'specifications');

  const category = await requireCategory(formData);
  if (!category) return { error: 'Pilih kategori produk terlebih dahulu.' };
  if (name.length < 5) return { error: 'Nama produk minimal 5 karakter.' };
  if (slug.length < 3) return { error: 'Slug URL minimal 3 karakter.' };
  if (description.length < 20) return { error: 'Deskripsi produk minimal 20 karakter.' };
  if (!['listed', 'hidden'].includes(visibility)) return { error: 'Pilih visibilitas katalog.' };

  const price = parsePrice(formData, 'price');
  if ('error' in price) return { error: price.error };
  const originalPrice = parsePrice(formData, 'originalPrice');
  if ('error' in originalPrice) return { error: originalPrice.error };
  if (originalPrice.value > 0 && originalPrice.value <= price.value) {
    return { error: 'Harga sebelum diskon harus lebih besar dari harga sekarang (atau dikosongkan).' };
  }
  const minOrder = parseIntBounded(formData, 'minOrder', 100_000);
  if ('error' in minOrder) return { error: minOrder.error };

  const images = extractImages(formData);
  if ('error' in images) return { error: images.error };

  if (await productSlugExists(slug, id)) {
    return { error: `Slug "${slug}" sudah dipakai produk lain. Ubah slug agar unik.` };
  }

  const specifications = buildSpecificationsJson(rawSpecifications, images.gallery, seoTitle, seoDescription, previous.specifications);
  const previousCategorySlug = await categorySlugOf(previous.categoryId);

  try {
    await updateProductById(id, {
      name,
      slug,
      description,
      shortDesc: shortDesc || null,
      price: price.value,
      originalPrice: originalPrice.value > 0 ? originalPrice.value : null,
      categoryId: category.id,
      brand,
      model,
      specifications,
      images: images.primary,
      inStock: visibility === 'listed',
      isFeatured: featured,
      isNew,
      minOrder: minOrder.value,
      unit,
    });
  } catch (error) {
    console.error('[v0] updateProductFullAction failed', error);
    return { error: 'Perubahan belum tersimpan karena kesalahan database. Coba lagi.' };
  }

  await recordActivity({
    actorEmail: user.email, actorName: user.name,
    action: 'update', entityType: 'product', entityId: id,
    entityLabel: name, detail: `Harga ${previous.price} → ${price.value}`,
  });
  revalidateCatalogPublic(previous.slug, previousCategorySlug ?? undefined);
  revalidateCatalogPublic(slug, category.slug);
  revalidatePath('/admin/products');
  redirect(`/admin/products/${encodeURIComponent(id)}?saved=1`);
}

function buildSpecificationsJson(
  rawSpecifications: string,
  gallery: string[],
  seoTitle: string,
  seoDescription: string,
  previousJson?: string | null,
) {
  const merged = safeParseObject(previousJson ?? null);
  const incoming = safeParseObject(rawSpecifications || '{}');
  // Mulai dari kunci sistem lama (selain yang akan diatur ulang di bawah).
  const systemKeys = ['_gallery', '_seoTitle', '_seoDescription'];
  const base: Record<string, string> = {};
  for (const [key, value] of Object.entries(merged)) {
    if (key.startsWith('_') && !systemKeys.includes(key)) base[key] = String(value);
  }
  for (const [key, value] of Object.entries(incoming)) {
    if (key.length > 0 && key.length <= 80 && String(value).trim() !== '') {
      base[key] = String(value).trim().slice(0, 400);
    }
  }
  if (gallery.length) base._gallery = JSON.stringify(gallery);
  if (seoTitle) base._seoTitle = seoTitle;
  if (seoDescription) base._seoDescription = seoDescription;
  return Object.keys(base).length ? JSON.stringify(base) : null;
}

async function categorySlugOf(categoryId: string) {
  const category = await getAdminCategory(categoryId);
  return category?.slug ?? null;
}

export async function deleteProductAction(formData: FormData) {
  const user = await getAdminUser();
  if (!user) redirect('/admin/login');
  const id = asText(formData, 'id');
  const product = id ? await getAdminProduct(id) : null;
  if (product) {
    const categorySlug = await categorySlugOf(product.categoryId);
    await deleteProductById(product.id);
    await recordActivity({
      actorEmail: user.email, actorName: user.name,
      action: 'delete', entityType: 'product', entityId: product.id,
      entityLabel: product.name, detail: `Slug ${product.slug} dihapus dari katalog`,
    });
    revalidateCatalogPublic(product.slug, categorySlug ?? undefined);
    revalidatePath('/admin/products');
  }
  redirect('/admin/products');
}

export async function duplicateProductAction(formData: FormData) {
  const user = await getAdminUser();
  if (!user) redirect('/admin/login');
  const id = asText(formData, 'id');
  const product = id ? await getAdminProduct(id) : null;
  if (!product) redirect('/admin/products?error=not-found');

  const now = new Date();
  let slug = toSlug(`${product.slug}-copy`);
  if (slug.length < 3) slug = `produk-${now.getTime()}`;
  for (let attempt = 1; attempt <= 5 && await productSlugExists(slug); attempt += 1) {
    slug = toSlug(`${product.slug}-copy-${attempt + 1}`) || `produk-${now.getTime()}-${attempt}`;
  }

  const newId = randomUUID();
  await insertProductRow({
    ...product,
    id: newId,
    slug,
    name: `${product.name} (salinan)`.slice(0, 180),
    inStock: false,
    viewCount: 0,
    createdAt: now,
    updatedAt: now,
  });
  await recordActivity({
    actorEmail: user.email, actorName: user.name,
    action: 'duplicate', entityType: 'product', entityId: newId,
    entityLabel: `${product.name} (salinan)`, detail: `Duplikat dari ${product.slug} — disembunyikan sampai diedit`,
  });
  revalidatePath('/admin/products');
  redirect(`/admin/products/${encodeURIComponent(newId)}?saved=duplicated`);
}

/* ─────────────────────────── kategori ─────────────────────────── */

export async function createCategoryAction(formData: FormData) {
  const user = await getAdminUser();
  if (!user) redirect('/admin/login');
  const name = asText(formData, 'name').slice(0, 90);
  const description = asText(formData, 'description').slice(0, 500);
  const image = asText(formData, 'image').slice(0, 2048);
  const sortOrderRaw = asText(formData, 'sortOrder') || '99';
  const slug = toSlug(asText(formData, 'slug') || name);

  if (name.length < 3 || slug.length < 3) redirect('/admin/categories?error=validation');
  if (!/^\d{1,3}$/.test(sortOrderRaw)) redirect('/admin/categories?error=validation');
  if (!/^[a-z0-9-]{3,120}$/.test(slug)) redirect('/admin/categories?error=validation');
  if (image && !isValidImageUrl(image)) redirect('/admin/categories?error=image');
  if (await categorySlugExists(slug)) redirect('/admin/categories?error=slug');

  await insertCategoryRow({
    id: randomUUID(),
    name,
    slug,
    description: description || null,
    image: image || null,
    sortOrder: Number(sortOrderRaw),
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  await recordActivity({
    actorEmail: user.email, actorName: user.name,
    action: 'create', entityType: 'category', entityLabel: name,
  });
  revalidatePath('/produk');
  revalidatePath('/');
  revalidatePath('/sitemap.xml');
  redirect('/admin/categories?saved=created');
}

export async function updateCategoryAction(formData: FormData) {
  const user = await getAdminUser();
  if (!user) redirect('/admin/login');
  const id = asText(formData, 'id');
  const previous = id ? await getAdminCategory(id) : null;
  if (!previous) redirect('/admin/categories?error=not-found');

  const name = asText(formData, 'name').slice(0, 90);
  const description = asText(formData, 'description').slice(0, 500);
  const image = asText(formData, 'image').slice(0, 2048);
  const sortOrderRaw = asText(formData, 'sortOrder') || String(previous.sortOrder);
  const slug = toSlug(asText(formData, 'slug') || name);

  if (name.length < 3 || slug.length < 3) redirect('/admin/categories?error=validation');
  if (!/^\d{1,3}$/.test(sortOrderRaw)) redirect('/admin/categories?error=validation');
  if (!/^[a-z0-9-]{3,120}$/.test(slug)) redirect('/admin/categories?error=validation');
  if (image && !isValidImageUrl(image)) redirect('/admin/categories?error=image');
  if (await categorySlugExists(slug, id)) redirect('/admin/categories?error=slug');

  await updateCategoryById(id, {
    name,
    slug,
    description: description || null,
    image: image || null,
    sortOrder: Number(sortOrderRaw),
  });
  await recordActivity({
    actorEmail: user.email, actorName: user.name,
    action: 'update', entityType: 'category', entityId: id, entityLabel: name,
  });
  revalidatePath('/produk');
  revalidatePath(`/produk/kategori/${previous.slug}`);
  revalidatePath(`/produk/kategori/${slug}`);
  revalidatePath('/');
  revalidatePath('/sitemap.xml');
  redirect('/admin/categories?saved=updated');
}

export async function deleteCategoryAction(formData: FormData) {
  const user = await getAdminUser();
  if (!user) redirect('/admin/login');
  const id = asText(formData, 'id');
  const category = id ? await getAdminCategory(id) : null;
  if (!category) redirect('/admin/categories?error=not-found');

  const counts = await getCategoryProductCounts();
  const usage = counts.find((row) => row.category.id === id)?.count ?? 0;
  if (Number(usage) > 0) redirect('/admin/categories?error=in-use');

  await deleteCategoryById(id);
  await recordActivity({
    actorEmail: user.email, actorName: user.name,
    action: 'delete', entityType: 'category', entityId: id, entityLabel: category.name,
  });
  revalidatePath('/produk');
  revalidatePath(`/produk/kategori/${category.slug}`);
  revalidatePath('/');
  revalidatePath('/sitemap.xml');
  redirect('/admin/categories?saved=deleted');
}

/* ─────────────────────── impor CSV massal ─────────────────────── */

const IMPORT_MAX_ROWS = 500;

/** Parser CSV sederhana namun benar: mendukung tanda kutip, koma, dan newline dalam sel. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') { field += '"'; index += 1; }
        else inQuotes = false;
      } else field += char;
      continue;
    }
    if (char === '"') { inQuotes = true; continue; }
    if (char === ',') { row.push(field); field = ''; continue; }
    if (char === '\n') { row.push(field); field = ''; rows.push(row); row = []; continue; }
    if (char === '\r') continue;
    field += char;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ''));
}

export async function importProductsCsvAction(
  _previousState: CsvImportState,
  formData: FormData,
): Promise<CsvImportState> {
  const user = await getAdminUser();
  if (!user) return { error: 'Sesi admin berakhir. Silakan masuk kembali.' };

  const file = formData.get('csvFile');
  if (!(file instanceof File) || file.size === 0) return { error: 'Pilih file CSV terlebih dahulu.' };
  if (file.size > 5 * 1024 * 1024) return { error: 'Ukuran file maksimal 5 MB.' };
  if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') return { error: 'File harus berformat .csv.' };

  const text = await file.text();
  const rows = parseCsv(text);
  if (rows.length < 2) return { error: 'CSV kosong atau hanya berisi header. Unduh template terlebih dahulu.' };

  const headers = rows[0].map((header) => header.trim().toLowerCase());
  const required = ['name', 'slug', 'category_slug', 'price', 'description'];
  const missing = required.filter((column) => !headers.includes(column));
  if (missing.length) return { error: `Kolom wajib tidak ada: ${missing.join(', ')}. Gunakan template resmi.` };

  const categoriesList = await getCategoryList();
  const byCategorySlug = new Map(categoriesList.map((category) => [category.slug, category.id]));

  const column = (cells: string[], key: string) => {
    const index = headers.indexOf(key);
    return index >= 0 ? (cells[index] ?? '').trim() : '';
  };

  let created = 0;
  let updated = 0;
  const failedRows: string[] = [];
  const now = new Date();

  for (let rowIndex = 1; rowIndex < Math.min(rows.length, IMPORT_MAX_ROWS + 1); rowIndex += 1) {
    const cells = rows[rowIndex];
    const label = `Baris ${rowIndex + 1}`;
    try {
      const name = column(cells, 'name').slice(0, 180);
      const slug = toSlug(column(cells, 'slug') || name);
      const categorySlug = column(cells, 'category_slug').toLowerCase();
      const priceRaw = column(cells, 'price') || '0';
      const description = column(cells, 'description').slice(0, 8000);
      const shortDesc = column(cells, 'short_desc').slice(0, 320);
      const originalPriceRaw = column(cells, 'original_price') || '0';
      const brand = column(cells, 'brand').slice(0, 80) || null;
      const model = column(cells, 'model').slice(0, 120) || null;
      const unit = column(cells, 'unit').slice(0, 40) || 'unit';
      const specifications = column(cells, 'specifications').slice(0, 6000);
      const imagesRaw = column(cells, 'images').slice(0, 4000);
      const inStock = (column(cells, 'in_stock') || 'true').toLowerCase() !== 'false';
      const isFeatured = column(cells, 'is_featured').toLowerCase() === 'true';
      const isNew = column(cells, 'is_new').toLowerCase() === 'true';
      const minOrderRaw = column(cells, 'min_order') || '1';

      if (name.length < 5 || slug.length < 3 || description.length < 20) {
        failedRows.push(`${label}: nama/slug/deskripsi terlalu pendek`);
        continue;
      }
      if (!/^\d{1,13}$/.test(priceRaw) || !/^\d{1,13}$/.test(originalPriceRaw)) {
        failedRows.push(`${label}: harga harus angka tanpa titik/koma`);
        continue;
      }
      const categoryId = byCategorySlug.get(categorySlug);
      if (!categoryId) {
        failedRows.push(`${label}: category_slug "${categorySlug}" tidak dikenal`);
        continue;
      }
      const imageUrls = imagesRaw.split('|').map((url) => url.trim()).filter(Boolean);
      if (imageUrls.some((url) => !isValidImageUrl(url))) {
        failedRows.push(`${label}: URL foto harus HTTPS atau path upload (pisahkan galeri dengan tanda |)`);
        continue;
      }
      if (!/^\d{1,6}$/.test(minOrderRaw)) {
        failedRows.push(`${label}: min_order harus angka`);
        continue;
      }

      const price = Number(priceRaw);
      const originalPrice = Number(originalPriceRaw);
      const values = {
        name,
        description,
        shortDesc: shortDesc || null,
        price,
        originalPrice: originalPrice > 0 ? originalPrice : null,
        categoryId,
        brand,
        model,
        specifications: specifications ? specifications : null,
        images: imageUrls[0] ?? null,
        inStock,
        isFeatured,
        isNew,
        minOrder: Number(minOrderRaw),
        unit,
        updatedAt: now,
      };

      const { sql } = await import('drizzle-orm');
      const existing = await productSlugExists(slug);
      if (existing) {
        const { products } = await import('@/lib/cms-db');
        const { cmsDb } = await import('@/lib/cms-db');
        await cmsDb.update(products).set(values).where(sql`${products.slug} = ${slug}`);
        updated += 1;
      } else {
        await insertProductRow({
          ...values,
          id: randomUUID(),
          slug,
          viewCount: 0,
          createdAt: now,
        });
        created += 1;
      }
    } catch (rowError) {
      failedRows.push(`${label}: ${rowError instanceof Error ? rowError.message.slice(0, 120) : 'gagal diproses'}`);
    }
  }

  await recordActivity({
    actorEmail: user.email, actorName: user.name,
    action: 'import', entityType: 'csv',
    entityLabel: file.name,
    detail: `${created} produk baru, ${updated} diperbarui, ${failedRows.length} gagal`,
  });

  revalidatePath('/');
  revalidatePath('/produk');
  revalidatePath('/sitemap.xml');
  revalidatePath('/admin/products');
  return { created, updated, failedRows: failedRows.slice(0, 25), error: undefined };
}

/* ───────────────────────── aksi massal produk (Task 16) ───────────────────────── */

export type BulkOperation = 'show' | 'hide' | 'feature' | 'unfeature' | 'delete';
export type BulkOperationResult = { error?: string; notice?: string };

const BULK_MAX = 100;
const BULK_OPERATIONS: BulkOperation[] = ['show', 'hide', 'feature', 'unfeature', 'delete'];

/**
 * Aksi massal atas pilihan produk di daftar katalog:
 * show → tayangkan, hide → sembunyikan, feature → unggulkan,
 * unfeature → hapus tanda unggulan, delete → hapus permanen.
 * Semua operasi wajib sesi admin, dibatasi 100 produk per operasi,
 * tercatat di jurnal audit, dan me-revalidate seluruh halaman terdampak.
 */
export async function bulkUpdateProductsAction(
  ids: string[],
  operation: BulkOperation,
): Promise<BulkOperationResult> {
  const user = await getAdminUser();
  if (!user) redirect('/admin/login');

  const cleanIds = Array.isArray(ids)
    ? [...new Set(ids.filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 80))].slice(0, BULK_MAX)
    : [];
  if (!cleanIds.length) return { error: 'Tidak ada produk yang dipilih.' };
  if (!BULK_OPERATIONS.includes(operation)) return { error: 'Operasi tidak dikenal.' };

  const { cmsDb, products } = await import('@/lib/cms-db');
  const { inArray } = await import('drizzle-orm');
  const rows = await cmsDb
    .select({ id: products.id, name: products.name, slug: products.slug })
    .from(products)
    .where(inArray(products.id, cleanIds));
  if (!rows.length) return { error: 'Produk tidak ditemukan — mungkin sudah dihapus.' };

  const now = new Date();
  const labelSummary = `${rows.map((row) => row.name).slice(0, 5).join(', ')}${rows.length > 5 ? ` +${rows.length - 5} lainnya` : ''}`;

  if (operation === 'delete') {
    for (const row of rows) {
      await deleteProductById(row.id);
    }
    await recordActivity({
      actorEmail: user.email, actorName: user.name,
      action: 'delete', entityType: 'product', entityId: null,
      entityLabel: `${rows.length} produk dihapus massal`, detail: labelSummary,
    });
    for (const row of rows) revalidateCatalogPublic(row.slug);
    revalidatePath('/produk/kategori');
    revalidatePath('/admin/products');
    return { notice: `${rows.length} produk dihapus permanen.` };
  }

  const setValues =
    operation === 'show' ? { inStock: true, updatedAt: now }
    : operation === 'hide' ? { inStock: false, updatedAt: now }
    : operation === 'feature' ? { isFeatured: true, updatedAt: now }
    : { isFeatured: false, updatedAt: now };

  await cmsDb.update(products).set(setValues).where(inArray(products.id, rows.map((row) => row.id)));

  const operationLabel =
    operation === 'show' ? 'ditayangkan'
    : operation === 'hide' ? 'disembunyikan'
    : operation === 'feature' ? 'ditandai unggulan'
    : 'dihapus dari unggulan';

  await recordActivity({
    actorEmail: user.email, actorName: user.name,
    action: 'update', entityType: 'product', entityId: null,
    entityLabel: `${rows.length} produk ${operationLabel}`, detail: labelSummary,
  });

  for (const row of rows) revalidateCatalogPublic(row.slug);
  revalidatePath('/produk/kategori');
  revalidatePath('/admin/products');
  return { notice: `${rows.length} produk berhasil ${operationLabel}.` };
}
