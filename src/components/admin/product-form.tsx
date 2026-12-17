'use client';

/**
 * BERKATCMS v2 — Formulir produk lengkap (dipakai oleh halaman Tambah Produk
 * dan Editor Produk). Fitur:
 * • Slug otomatis dari nama (tetap bisa diubah manual)
 * • Upload foto drag & drop → /api/admin/uploads (sharp + watermark otomatis)
 * • Multi-foto dengan urutan: foto pertama = foto utama katalog
 * • Editor spesifikasi teknis baris-dinamis (key–value)
 * • SEO meta title/description + pratinjau hasil Google secara langsung
 *
 * Semua field dikontrol React sehingga nilai TIDAK hilang ketika server action
 * mengembalikan error (React 19 mereset field uncontrolled setelah submit).
 */
import { useActionState, useMemo, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import {
  ArrowDownToLine, ArrowLeftRight, CircleAlert, CircleCheck, GripVertical, ImagePlus,
  Loader2, SearchCheck, Trash2, TriangleAlert, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export type CategoryOption = { id: string; name: string; slug: string };

export type ProductFormValues = {
  id?: string;
  name: string;
  slug: string;
  categoryId: string;
  brand: string;
  model: string;
  shortDesc: string;
  description: string;
  price: string;
  originalPrice: string;
  unit: string;
  minOrder: string;
  visibility: 'listed' | 'hidden';
  featured: boolean;
  isNew: boolean;
  images: string[];
  specifications: { key: string; value: string }[];
  seoTitle: string;
  seoDescription: string;
};

type ProductActionState = { error?: string };
type SpecRow = { key: string; value: string };

function slugify(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="h-11 gap-2 bg-teal-900 px-6 text-white hover:bg-teal-800">
      {pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <CircleCheck aria-hidden="true" className="size-4" />}
      {pending ? 'Menyimpan…' : label}
    </Button>
  );
}

const inputClass = 'h-10 rounded-md border border-input bg-background px-3 text-sm';

export function ProductForm({
  mode,
  categories,
  siteUrl,
  action,
  initialValues,
}: {
  mode: 'create' | 'edit';
  categories: CategoryOption[];
  siteUrl: string;
  action: (state: ProductActionState, formData: FormData) => Promise<ProductActionState>;
  initialValues: ProductFormValues;
}) {
  const [state, formAction] = useActionState(action, {});
  const [name, setName] = useState(initialValues.name);
  const [slug, setSlug] = useState(initialValues.slug);
  const [slugEdited, setSlugEdited] = useState(Boolean(initialValues.slug));
  const [categoryId, setCategoryId] = useState(initialValues.categoryId);
  const [brand, setBrand] = useState(initialValues.brand);
  const [model, setModel] = useState(initialValues.model);
  const [shortDesc, setShortDesc] = useState(initialValues.shortDesc);
  const [description, setDescription] = useState(initialValues.description);
  const [price, setPrice] = useState(initialValues.price);
  const [originalPrice, setOriginalPrice] = useState(initialValues.originalPrice);
  const [unit, setUnit] = useState(initialValues.unit);
  const [minOrder, setMinOrder] = useState(initialValues.minOrder);
  const [visibility, setVisibility] = useState(initialValues.visibility);
  const [featured, setFeatured] = useState(initialValues.featured);
  const [isNew, setIsNew] = useState(initialValues.isNew);
  const [seoTitle, setSeoTitle] = useState(initialValues.seoTitle);
  const [seoDescription, setSeoDescription] = useState(initialValues.seoDescription);
  const [images, setImages] = useState<string[]>(initialValues.images);
  const [specs, setSpecs] = useState<SpecRow[]>(initialValues.specifications);
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const specsJson = useMemo(() => JSON.stringify(
    Object.fromEntries(specs.filter((row) => row.key.trim() && row.value.trim()).map((row) => [row.key.trim(), row.value.trim()])),
  ), [specs]);
  const imagesList = useMemo(() => images.filter(Boolean).join('\n'), [images]);

  const previewTitle = (seoTitle || `${name}${brand ? ` — ${brand}` : ''}`.trim() || 'Nama produk').slice(0, 65);
  const previewDescription = (seoDescription || shortDesc || 'Deskripsi produk akan tampil di sini untuk hasil pencarian.').slice(0, 165);
  const previewUrl = `${siteUrl}/produk/${slug || 'slug-produk'}`;

  function handleNameChange(value: string) {
    setName(value);
    if (!slugEdited) setSlug(slugify(value));
  }

  async function uploadFiles(fileList: FileList) {
    if (!fileList.length) return;
    if (images.length + fileList.length > 12) {
      setUploadMessage({ ok: false, text: 'Maksimal 12 foto per produk.' });
      return;
    }
    setUploading(true);
    setUploadMessage(null);
    try {
      const formData = new FormData();
      Array.from(fileList).forEach((file) => formData.append('files', file));
      const response = await fetch('/api/admin/uploads', { method: 'POST', body: formData });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.uploaded?.length) {
        const detail = payload?.errors?.[0]?.message || payload?.message || 'Upload gagal. Coba lagi.';
        setUploadMessage({ ok: false, text: detail });
        return;
      }
      const urls: string[] = payload.uploaded.map((item: { url: string }) => item.url);
      setImages((current) => [...current, ...urls].slice(0, 12));
      const failed = payload.errors?.length
        ? ` (${payload.errors.length} file gagal: ${payload.errors[0].message})`
        : '';
      setUploadMessage({ ok: true, text: `${urls.length} foto berhasil diproses otomatis (WebP + watermark).${failed}` });
    } catch {
      setUploadMessage({ ok: false, text: 'Koneksi upload terputus. Periksa jaringan lalu coba lagi.' });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function moveImage(index: number, direction: -1 | 1) {
    setImages((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  return (
    <form action={formAction} className="flex flex-col gap-6">
      {initialValues.id ? <input type="hidden" name="id" value={initialValues.id} /> : null}
      <input type="hidden" name="specifications" value={specsJson} />
      <input type="hidden" name="imagesList" value={imagesList} />

      {state.error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> {state.error}
        </p>
      ) : null}

      {/* ── Identitas produk ── */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-teal-800">1 · Identitas produk</h2>
        <div className="mt-4 grid gap-4">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Nama produk <span className="text-xs font-normal text-red-600">wajib, minimal 5 karakter</span>
            <Input name="name" required minLength={5} maxLength={180} value={name} onChange={(event) => handleNameChange(event.target.value)} placeholder="Contoh: AC Split Daikin 1 PK Inverter R32" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Slug URL (otomatis)
              <Input name="slug" value={slug} onChange={(event) => { setSlug(slugify(event.target.value)); setSlugEdited(true); }} placeholder="ac-split-daikin-1pk" />
              <span className="text-xs font-normal text-muted-foreground">{siteUrl}/produk/{slug || '…'}</span>
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Kategori <span className="text-xs font-normal text-red-600">wajib</span>
              <select name="categoryId" value={categoryId} onChange={(event) => setCategoryId(event.target.value)} required className={inputClass}>
                <option value="">Pilih kategori…</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Merek / brand
              <Input name="brand" maxLength={80} value={brand} onChange={(event) => setBrand(event.target.value)} placeholder="Daikin, Panasonic, Bitzer…" />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Model / part number
              <Input name="model" maxLength={120} value={model} onChange={(event) => setModel(event.target.value)} placeholder="FTKC25Q2V1V" />
            </label>
          </div>
        </div>
      </section>

      {/* ── Konten ── */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-teal-800">2 · Konten deskripsi</h2>
        <div className="mt-4 grid gap-4">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Deskripsi ringkas
            <Input name="shortDesc" maxLength={320} value={shortDesc} onChange={(event) => setShortDesc(event.target.value)} placeholder="Satu kalimat jualan utama — tampil di kartu katalog & hasil pencarian" />
            <span className="text-xs font-normal text-muted-foreground">{shortDesc.length}/320</span>
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Deskripsi lengkap <span className="text-xs font-normal text-red-600">wajib, minimal 20 karakter</span>
            <Textarea name="description" required minLength={20} maxLength={8000} rows={7} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Jelaskan keunggulan, spesifikasi, aplikasi, dan garansi produk. Tulis untuk pembeli, bukan untuk mesin pencari." />
          </label>

          <fieldset className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <legend className="px-1 text-sm font-semibold">Spesifikasi teknis (opsional)</legend>
            <p className="text-xs text-muted-foreground">Contoh kunci: refrigerant, horsepower, kapasitas_btu, tegangan, dimensi. Kunci & nilai teknis otomatis masuk JSON-LD Product untuk SEO.</p>
            <div className="mt-3 flex flex-col gap-2">
              {specs.map((row, index) => (
                <div key={row.key + String(index)} className="flex items-center gap-2">
                  <GripVertical aria-hidden="true" className="size-4 shrink-0 text-slate-300" />
                  <input aria-label="Nama spesifikasi" className={`${inputClass} w-44 shrink-0`} value={row.key}
                    onChange={(event) => setSpecs((current) => current.map((item, i) => (i === index ? { ...item, key: event.target.value } : item)))}
                    placeholder="refrigerant" />
                  <input aria-label="Nilai spesifikasi" className={`${inputClass} flex-1`} value={row.value}
                    onChange={(event) => setSpecs((current) => current.map((item, i) => (i === index ? { ...item, value: event.target.value } : item)))}
                    placeholder="R32" />
                  <button type="button" aria-label="Hapus spesifikasi" className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"
                    onClick={() => setSpecs((current) => current.filter((_, i) => i !== index))}>
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                </div>
              ))}
              <button type="button" className="inline-flex w-fit items-center gap-2 rounded-lg border border-dashed border-teal-300 bg-teal-50 px-3 py-2 text-sm font-medium text-teal-800 hover:bg-teal-100"
                onClick={() => setSpecs((current) => [...current, { key: '', value: '' }])}>
                <ImagePlus aria-hidden="true" className="size-4" /> Tambah baris spesifikasi
              </button>
            </div>
          </fieldset>
        </div>
      </section>

      {/* ── Foto ── */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-teal-800">3 · Foto produk</h2>
        <p className="mt-1 text-sm text-muted-foreground">Foto pertama menjadi foto utama katalog. Sistem otomatis memutar (EXIF), memperkecil ke 1600 px, mengubah ke WebP, dan menambahkan watermark.</p>
        <div
          className="mt-4 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-teal-300 bg-teal-50/60 px-6 py-8 text-center transition hover:bg-teal-50"
          onDragOver={(event) => { event.preventDefault(); }}
          onDrop={(event) => { event.preventDefault(); if (event.dataTransfer.files.length) void uploadFiles(event.dataTransfer.files); }}
        >
          <ImagePlus aria-hidden="true" className="size-8 text-teal-700" />
          <p className="text-sm font-medium">Tarik & lepas foto ke sini</p>
          <p className="text-xs text-muted-foreground">JPG, PNG, WebP, GIF, BMP, TIFF · maks 20 MB · maks 12 foto</p>
          <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/tiff,image/avif" multiple className="hidden" id="product-photo-input"
            onChange={(event) => { if (event.target.files) void uploadFiles(event.target.files); }} />
          <Button type="button" variant="outline" className="mt-2" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
            {uploading ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <ArrowDownToLine aria-hidden="true" className="size-4" />}
            {uploading ? 'Memproses…' : 'Pilih file'}
          </Button>
        </div>

        {uploadMessage ? (
          <p role={uploadMessage.ok ? 'status' : 'alert'} className={`mt-3 flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm ${uploadMessage.ok ? 'border border-emerald-200 bg-emerald-50 text-emerald-800' : 'border border-red-200 bg-red-50 text-red-800'}`}>
            {uploadMessage.ok ? <CircleCheck aria-hidden="true" className="size-4 shrink-0" /> : <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />}
            {uploadMessage.text}
          </p>
        ) : null}

        {images.length ? (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {images.map((url, index) => (
              <li key={`${url}-${index}`} className="group relative overflow-hidden rounded-xl border border-border bg-slate-50">
                <span className="absolute left-2 top-2 z-10 rounded-full bg-teal-900 px-2 py-0.5 text-[10px] font-bold text-white">
                  {index === 0 ? 'UTAMA' : `#${index + 1}`}
                </span>
                { }
                <img src={url} alt={`Foto ${index + 1}`} className="aspect-square w-full object-contain" />
                <div className="flex items-center justify-between border-t border-border bg-white px-2 py-1.5">
                  <div className="flex items-center gap-1">
                    <button type="button" aria-label="Geser ke kiri" disabled={index === 0} className="rounded p-1.5 text-slate-500 hover:bg-muted disabled:opacity-30" onClick={() => moveImage(index, -1)}>
                      <ArrowLeftRight aria-hidden="true" className="size-3.5 -scale-x-100" />
                    </button>
                    <button type="button" aria-label="Geser ke kanan" disabled={index === images.length - 1} className="rounded p-1.5 text-slate-500 hover:bg-muted disabled:opacity-30" onClick={() => moveImage(index, 1)}>
                      <ArrowLeftRight aria-hidden="true" className="size-3.5" />
                    </button>
                  </div>
                  <button type="button" aria-label="Hapus foto" className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700" onClick={() => setImages((current) => current.filter((_, i) => i !== index))}>
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Belum ada foto — produk tetap bisa disimpan, tapi katalog tampil lebih menarik dengan foto asli.</p>
        )}

        <label className="mt-4 flex flex-col gap-2 text-sm font-medium">
          Tambah foto via URL (opsional)
          <Input placeholder="https://…/foto-produk.webp" className="max-w-lg"
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                const value = (event.target as HTMLInputElement).value.trim();
                const valid = value.startsWith('https://') || (value.startsWith('/') && !value.startsWith('//'));
                if (valid && images.length < 12) {
                  setImages((current) => [...current, value]);
                  (event.target as HTMLInputElement).value = '';
                }
              }
            }} />
          <span className="text-xs font-normal text-muted-foreground">Tekan Enter untuk menambahkan URL ke daftar foto.</span>
        </label>
      </section>

      {/* ── Harga & ketersediaan ── */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-teal-800">4 · Harga &amp; ketersediaan</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Harga sekarang (rupiah)
            <Input name="price" inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value.replace(/[^\d]/g, ''))} placeholder="3500000" required />
            <span className="text-xs font-normal text-muted-foreground">Isi 0 bila harga hanya lewat penawaran — tanpa titik/koma.</span>
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Harga sebelum diskon (opsional)
            <Input name="originalPrice" inputMode="numeric" value={originalPrice} onChange={(event) => setOriginalPrice(event.target.value.replace(/[^\d]/g, ''))} placeholder="4200000" />
            <span className="text-xs font-normal text-muted-foreground">Harus lebih besar dari harga sekarang; menampilkan badge diskon.</span>
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Satuan
            <Input name="unit" maxLength={40} value={unit} onChange={(event) => setUnit(event.target.value)} placeholder="unit" />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Pesanan minimum
            <Input name="minOrder" inputMode="numeric" value={minOrder} onChange={(event) => setMinOrder(event.target.value.replace(/[^\d]/g, ''))} placeholder="1" />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Visibilitas katalog
            <select name="visibility" value={visibility} onChange={(event) => setVisibility(event.target.value as 'listed' | 'hidden')} className={inputClass}>
              <option value="listed">Tayang di katalog publik</option>
              <option value="hidden">Disembunyikan (draft)</option>
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Produk unggulan
              <select name="featured" value={featured ? 'yes' : 'no'} onChange={(event) => setFeatured(event.target.value === 'yes')} className={inputClass}>
                <option value="no">Tidak</option>
                <option value="yes">Ya — tampil di beranda</option>
              </select>
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Lencana &quot;Baru&quot;
              <select name="isNew" value={isNew ? 'yes' : 'no'} onChange={(event) => setIsNew(event.target.value === 'yes')} className={inputClass}>
                <option value="no">Tidak</option>
                <option value="yes">Ya</option>
              </select>
            </label>
          </div>
        </div>
      </section>

      {/* ── SEO ── */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-teal-800"><SearchCheck aria-hidden="true" className="size-4" /> 5 · SEO hasil pencarian</h2>
        <p className="mt-1 text-sm text-muted-foreground">Kosongkan untuk memakai judul &amp; deskripsi otomatis. Pratinjau di bawah meniru tampilan hasil Google.</p>
        <div className="mt-4 grid gap-4">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Meta title
            <Input name="seoTitle" maxLength={70} value={seoTitle} onChange={(event) => setSeoTitle(event.target.value)} placeholder="Jual AC Split Daikin 1 PK Inverter R32 — Distributor Resmi" />
            <span className="text-xs font-normal text-muted-foreground">{seoTitle.length}/70 karakter — ideal ≤ 60</span>
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Meta description
            <Textarea name="seoDescription" maxLength={170} rows={3} value={seoDescription} onChange={(event) => setSeoDescription(event.target.value)} placeholder="Harga distributor AC Split Daikin 1 PK Inverter, ready stock gudang MM2100 Bekasi, garansi resmi, kirim ke 34 provinsi." />
            <span className="text-xs font-normal text-muted-foreground">{seoDescription.length}/170 karakter — ideal 140–160</span>
          </label>
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:max-w-xl">
            <p className="truncate text-[13px] text-emerald-700">{previewUrl}</p>
            <p className="mt-1 truncate text-lg leading-6 text-blue-700">{previewTitle}</p>
            <p className="mt-1 line-clamp-2 text-[13px] leading-5 text-slate-600">{previewDescription}</p>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-end gap-3 border-t border-border pt-5">
        <SubmitButton label={mode === 'create' ? 'Publikasikan produk' : 'Simpan perubahan'} />
      </div>
    </form>
  );
}
