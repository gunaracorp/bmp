import { FileDown, FileSpreadsheet, FileUp, Upload } from 'lucide-react';
import { CsvImportForm } from '@/components/admin/csv-import-form';

export const metadata = { title: 'Alat bulk katalog', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const steps = [
  {
    title: '1 · Unduh template',
    body: 'Template memuat header resmi plus dua contoh baris. Isi data produk Anda dengan mengikuti format contoh.',
  },
  {
    title: '2 · Atau ekspor data saat ini',
    body: 'Ekspor seluruh katalog ke CSV, edit di Excel/Google Sheets (misalnya koreksi harga massal), lalu impor kembali — slug yang sama otomatis memperbarui produk.',
  },
  {
    title: '3 · Impor & laporan per baris',
    body: 'Sistem memvalidasi setiap baris (kategori, harga, URL foto HTTPS). Baris yang gagal dilaporkan spesifik tanpa menggagalkan baris lain.',
  },
];

export default function AdminToolsPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">BerkatCMS v2 · Alat</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Impor &amp; ekspor massal</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Tambah ratusan produk sekaligus atau lakukan koreksi harga massal tanpa menyentuh satu baris kode. Semua perubahan tercatat di jurnal aktivitas.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        <a href="/api/admin/products/export?template" className="group flex flex-col gap-2 rounded-2xl border border-border bg-white p-5 shadow-sm transition hover:border-teal-300 hover:shadow">
          <FileDown aria-hidden="true" className="size-6 text-teal-800" />
          <h2 className="text-sm font-semibold">Unduh template CSV</h2>
          <p className="text-xs leading-5 text-muted-foreground">Format resmi BerkatCMS dengan dua contoh baris siap hapus.</p>
        </a>
        <a href="/api/admin/products/export" className="group flex flex-col gap-2 rounded-2xl border border-border bg-white p-5 shadow-sm transition hover:border-teal-300 hover:shadow">
          <FileSpreadsheet aria-hidden="true" className="size-6 text-teal-800" />
          <h2 className="text-sm font-semibold">Ekspor seluruh katalog</h2>
          <p className="text-xs leading-5 text-muted-foreground">Semua produk dengan kategori, harga, spesifikasi, dan status tayang.</p>
        </a>
      </section>

      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-teal-800"><FileUp aria-hidden="true" className="size-4" /> Impor CSV</h2>
        <div className="mt-4"><CsvImportForm /></div>
      </section>

      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-teal-800"><Upload aria-hidden="true" className="size-4" /> Alur kerja yang disarankan</h2>
        <ol className="mt-4 grid gap-3">
          {steps.map((step) => (
            <li key={step.title} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-sm font-semibold">{step.title}</h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          Catatan: kolom <code className="rounded bg-muted px-1">specifications</code> berisi JSON, misalnya <code className="rounded bg-muted px-1">{'{"refrigerant":"R32","horsepower":"1 PK"}'}</code>. Untuk galeri foto, pisahkan beberapa URL dengan tanda <code className="rounded bg-muted px-1">|</code>.
        </p>
      </section>
    </div>
  );
}
