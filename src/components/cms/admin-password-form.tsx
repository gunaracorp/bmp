'use client';

/**
 * BERKATCMS v2 — Formulir ganti kata sandi admin (Task 16).
 * Dipakai di /admin/settings; memanggil changeAdminPasswordAction via
 * useActionState. Setelah berhasil server me-redirect ke login (?changed=1)
 * sehingga pemilik langsung memverifikasi kata sandi baru.
 */
import { useActionState, useState } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { changeAdminPasswordAction } from '@/app/admin/security-actions';

const inputClass =
  'h-12 w-full rounded-xl border border-input bg-background px-4 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-1';

export function AdminPasswordForm({ passwordManagedInCms }: { passwordManagedInCms: boolean }) {
  const [state, formAction, pending] = useActionState(
    changeAdminPasswordAction,
    null as { error?: string } | null,
  );
  const [showAll, setShowAll] = useState(false);
  const inputType = showAll ? 'text' : 'password';

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-5">
      {state?.error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {state.error}
        </p>
      ) : null}

      <div className="flex items-end justify-between gap-3">
        <label className="flex flex-1 flex-col gap-2 text-sm font-medium">
          Kata sandi saat ini
          <input name="currentPassword" type={inputType} required autoComplete="current-password" className={inputClass} />
        </label>
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium text-muted-foreground transition hover:bg-muted"
          aria-pressed={showAll}
        >
          {showAll ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
          {showAll ? 'Sembunyikan' : 'Tampilkan'}
        </button>
      </div>

      <label className="flex flex-col gap-2 text-sm font-medium">
        Kata sandi baru
        <input
          name="newPassword"
          type={inputType}
          required
          minLength={10}
          maxLength={128}
          autoComplete="new-password"
          className={inputClass}
        />
        <span className="text-xs font-normal text-muted-foreground">
          Minimal 10 karakter; campur huruf besar, huruf kecil, dan angka agar kuat.
        </span>
      </label>

      <label className="flex flex-col gap-2 text-sm font-medium">
        Ulangi kata sandi baru
        <input name="confirmPassword" type={inputType} required minLength={10} maxLength={128} autoComplete="new-password" className={inputClass} />
      </label>

      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
        Setelah disimpan, seluruh sesi aktif (termasuk perangkat lain) ditutup otomatis dan Anda akan diminta login
        ulang dengan kata sandi baru.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-900 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <KeyRound aria-hidden="true" className="size-4" />
          {pending ? 'Menyimpan…' : 'Ganti kata sandi'}
        </button>
        <span className="text-xs text-muted-foreground">
          {passwordManagedInCms
            ? 'Kata sandi saat ini tersimpan aman (hash) di database CMS.'
            : 'Kata sandi saat ini masih bawaan env/default — segera ganti di sini agar aman.'}
        </span>
      </div>
    </form>
  );
}
