'use server';

/**
 * BERKATCMS v2 — Action keamanan akun admin (Task 16).
 *
 * Ganti kata sandi langsung dari /admin/settings:
 * • Wajib sesi admin aktif + kata sandi saat ini benar.
 * • Sandi baru di-hash scrypt (salt acak per pengguna) lalu disimpan di
 *   cms_settings; versi dinaikkan → seluruh sesi lama (termasuk sesi
 *   perangkat lain) otomatis tidak sah dan admin diminta login ulang.
 * • Sebelum pernah diganti, verifikasi memakai kata sandi env/default —
 *   alur pertama kali tetap mulus tanpa konfigurasi tambahan.
 */
import { redirect } from 'next/navigation';
import { getAdminUser } from '@/lib/auth';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  hashPassword,
  passwordIssues,
  verifyPassword,
} from '@/lib/admin-security';
import { getAdminPasswordHash, getAdminPasswordVersion, recordActivity, setAdminPassword } from '@/lib/cms-db';

function envAdminPassword() {
  return process.env.BMP_LOCAL_ADMIN_PASSWORD || 'bmp-admin-2026';
}

export type PasswordChangeState = { error?: string };

export async function changeAdminPasswordAction(
  _prev: unknown,
  formData: FormData,
): Promise<PasswordChangeState> {
  const user = await getAdminUser().catch(() => null);
  if (!user) redirect('/admin/login');

  const currentPassword = String(formData.get('currentPassword') ?? '');
  const newPassword = String(formData.get('newPassword') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');

  if (!currentPassword || !newPassword || !confirmPassword) {
    return { error: 'Semua kolom wajib diisi.' };
  }

  const storedHash = await getAdminPasswordHash().catch(() => null);
  const currentOk = storedHash
    ? await verifyPassword(currentPassword, storedHash).catch(() => false)
    : currentPassword === envAdminPassword();
  if (!currentOk) {
    return { error: 'Kata sandi saat ini tidak sesuai.' };
  }

  if (newPassword !== confirmPassword) {
    return { error: 'Konfirmasi kata sandi baru tidak cocok.' };
  }

  const issues = passwordIssues(newPassword);
  if (issues.length) {
    return { error: `Kata sandi baru belum memenuhi syarat — ${issues.join(', ')}.` };
  }
  if (newPassword.length < PASSWORD_MIN_LENGTH || newPassword.length > PASSWORD_MAX_LENGTH) {
    return { error: `Panjang kata sandi harus ${PASSWORD_MIN_LENGTH}–${PASSWORD_MAX_LENGTH} karakter.` };
  }
  if (newPassword === currentPassword) {
    return { error: 'Kata sandi baru harus berbeda dari kata sandi saat ini.' };
  }

  const previousVersion = await getAdminPasswordVersion().catch(() => 0);
  const nextVersion = previousVersion + 1;
  await setAdminPassword(await hashPassword(newPassword), nextVersion);

  try {
    await recordActivity({
      actorEmail: user.email,
      actorName: user.name,
      action: 'update',
      entityType: 'auth',
      entityId: null,
      entityLabel: 'Kata sandi admin diganti',
      detail: `Versi kata sandi ${previousVersion} → ${nextVersion}; semua sesi lama ditutup`,
    });
  } catch {
    // Audit tidak boleh menggagalkan pergantian sandi.
  }

  // Sesi saat ini membawa pv lama → langsung tidak sah. Paksa login ulang
  // dengan kata sandi baru agar pemilik langsung membuktikan sandi berfungsi.
  redirect('/admin/login?changed=1');
}
