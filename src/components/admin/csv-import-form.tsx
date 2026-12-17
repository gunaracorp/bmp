'use client';

/**
 * BERKATCMS v2 — Formulir impor CSV massal dengan laporan hasil per baris.
 */
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { CircleAlert, CircleCheck, FileSpreadsheet, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { importProductsCsvAction, type CsvImportState } from '@/app/admin/product-actions';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="h-11 gap-2 bg-teal-900 px-5 text-white hover:bg-teal-800">
      {pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <FileSpreadsheet aria-hidden="true" className="size-4" />}
      {pending ? 'Mengimpor…' : 'Impor sekarang'}
    </Button>
  );
}

export function CsvImportForm() {
  const [state, formAction] = useActionState<CsvImportState, FormData>(importProductsCsvAction, {});

  return (
    <div className="flex flex-col gap-4">
      <form action={formAction} className="grid gap-4">
        <label className="flex flex-col gap-2 text-sm font-medium">
          File CSV produk
          <input type="file" name="csvFile" accept=".csv,text/csv" required className="block w-full cursor-pointer rounded-lg border border-input bg-background px-3 py-2.5 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-teal-900 file:px-3 file:py-2 file:text-white" />
          <span className="text-xs font-normal text-muted-foreground">Maksimal 500 baris / 5 MB per impor. Kolom wajib: name, slug, category_slug, price, description.</span>
        </label>
        <SubmitButton />
      </form>

      {state.error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> {state.error}
        </p>
      ) : null}

      {typeof state.created === 'number' ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <p className="flex items-center gap-2 font-semibold"><CircleCheck aria-hidden="true" className="size-4" /> Impor selesai</p>
          <p className="mt-1">{state.created} produk baru dibuat · {state.updated} produk diperbarui · {state.failedRows?.length ?? 0} baris gagal.</p>
          {state.failedRows?.length ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-700">
              {state.failedRows.map((row) => <li key={row}>{row}</li>)}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
