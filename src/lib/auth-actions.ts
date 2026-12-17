'use server';

/**
 * Server actions autentikasi lokal (mode sandbox/development).
 * File terpisah dengan directive 'use server' top-level agar aman diimpor
 * langsung oleh Client Component (admin-login-form) tanpa menyeret modul
 * server lain (next/headers) ke bundel client.
 *
 * Task 16 — penguatan keamanan:
 * • Rate limiting: 5 kegagalan per identitas (email + IP) dalam 15 menit
 *   → kunci 15 menit (anti brute-force; pelacak di memori proses).
 * • Kata sandi diverifikasi dari hash scrypt di cms_settings bila tersedia
 *   (hasil "Ganti kata sandi" di /admin/settings), fallback ke env.
 * • Cookie sesi menandatangani versi kata sandi (pv) — ganti sandi = semua
 *   sesi lama mati.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import {
  checkLoginGate,
  clearLoginFailures,
  clientIpFromHeaders,
  registerLoginFailure,
  verifyPassword,
} from '@/lib/admin-security';

const LOCAL_SESSION_COOKIE = 'bmp_admin_session';

function envAdminEmail() {
  return (process.env.CMS_ADMIN_EMAIL?.trim() || 'admin@berkatmandiri.co.id').toLowerCase();
}

function envAdminPassword() {
  return process.env.BMP_LOCAL_ADMIN_PASSWORD || 'bmp-admin-2026';
}

/** Bandingkan rahasia secara waktu-konstan (hindari kebocoran timing). */
function safeEqual(a: string, b: string) {
  const da = createHmac('sha256', 'bmp-const-compare').update(a).digest();
  const db = createHmac('sha256', 'bmp-const-compare').update(b).digest();
  return timingSafeEqual(da, db);
}

/**
 * Login lokal: validasi kredensial (rate-limited), tandatangani cookie sesi
 * dengan versi kata sandi aktif, lalu catat peristiwa ke jurnal audit.
 */
export async function localSignInAction(_prev: unknown, formData: FormData): Promise<{ error?: string }> {
  const { getAdminPasswordHash, getAdminPasswordVersion, recordActivity } = await import('@/lib/cms-db');

  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');

  const headerBag = await headers();
  const ip = clientIpFromHeaders(headerBag);

  const gate = email ? checkLoginGate(email, ip) : { ok: true as const };
  if (!gate.ok) {
    const minutes = Math.ceil(gate.retryAfterSeconds / 60);
    return { error: `Terlalu banyak percobaan gagal. Akun dikunci sementara — coba lagi dalam ±${minutes} menit.` };
  }

  const adminEmail = envAdminEmail();
  const adminPassword = envAdminPassword();

  let passwordOk = false;
  if (email === adminEmail) {
    const storedHash = await getAdminPasswordHash().catch(() => null);
    if (storedHash) {
      passwordOk = await verifyPassword(password, storedHash).catch(() => false);
    }
    if (!passwordOk && !storedHash) {
      passwordOk = safeEqual(password, adminPassword);
    }
  }

  if (email !== adminEmail || !passwordOk) {
    if (email) registerLoginFailure(email, ip);
    return { error: 'Email atau kata sandi tidak sesuai. Periksa kembali lalu coba lagi.' };
  }

  // Tanda tangan sesi (HMAC) — payload berisi email, nama, masa berlaku,
  // dan versi kata sandi saat ini.
  const secret = process.env.NEON_AUTH_COOKIE_SECRET || 'bmp-local-development-secret-v1';
  let passwordVersion = 0;
  try {
    passwordVersion = await getAdminPasswordVersion();
  } catch {
    passwordVersion = 0;
  }
  const payload = {
    email: adminEmail,
    name: 'Admin Berkat Mandiri',
    exp: Date.now() + 12 * 60 * 60 * 1000,
    pv: passwordVersion,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret).update(body).digest('base64url');

  const store = await cookies();
  store.set(LOCAL_SESSION_COOKIE, `${body}.${signature}`, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
  });

  clearLoginFailures(email, ip);
  try {
    await recordActivity({
      actorEmail: adminEmail,
      actorName: 'Admin Berkat Mandiri',
      action: 'login',
      entityType: 'auth',
      entityId: null,
      entityLabel: 'Login berhasil',
      detail: `IP ${ip} · mode lokal`,
    });
  } catch {
    // Jurnal audit tidak boleh menggagalkan login.
  }

  return {};
}

/** Logout lokal — hapus cookie sesi lalu ke halaman login. */
export async function localSignOutAction(): Promise<void> {
  const store = await cookies();
  store.delete(LOCAL_SESSION_COOKIE);
  const { redirect } = await import('next/navigation');
  redirect('/admin/login');
}
