/**
 * BERKATCMS v2 — Modul keamanan akun admin (Task 16).
 *
 * 1. KATA SANDI TERKELOLA DARI CMS
 *    Hash scrypt disimpan pada cms_settings (key `admin_password_hash`) —
 *    owner bisa ganti kata sandi langsung dari /admin/settings tanpa env
 *    maupun akses hosting. Selama belum diganti, kata sandi env
 *    (BMP_LOCAL_ADMIN_PASSWORD / default dev) tetap berlaku.
 *
 *    Setiap pergantian kata sandi menaikkan `admin_password_version` —
 *    nomor versi ikut ditandatangani ke cookie sesi sehingga SEMUA sesi
 *    lama langsung tidak sah setelah kata sandi berganti.
 *
 * 2. ANTI BRUTE-FORCE LOGIN LOKAL
 *    Pelacak percobaan gagal per identitas (email + IP) di memori proses:
 *    5 kegagalan dalam jendela 15 menit → dikunci 15 menit. Cukup untuk
 *    menghentikan serangan kamus sambil tetap ramah operator manusia.
 *
 * Modul server murni (diimpor server actions auth-actions.ts dan server
 * components; tidak dibundel ke client).
 */
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;

export const SETTING_PASSWORD_HASH = 'admin_password_hash';
export const SETTING_PASSWORD_VERSION = 'admin_password_version';

/* ───────────────────────── hash & verifikasi ───────────────────────── */

/** Format tersimpan: `scrypt$<saltHex>$<hashHex>` (salt 16 B, kunci 64 B). */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const salt = Buffer.from(parts[1], 'hex');
  const expected = Buffer.from(parts[2], 'hex');
  if (!salt.length || expected.length !== 64) return false;
  const derived = await scrypt(password, salt, 64);
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

/** Kekuatan sandi untuk pesan validasi (bukan pengganti panjang minimum). */
export function passwordIssues(password: string): string[] {
  const issues: string[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) issues.push(`minimal ${PASSWORD_MIN_LENGTH} karakter`);
  if (password.length > PASSWORD_MAX_LENGTH) issues.push(`maksimal ${PASSWORD_MAX_LENGTH} karakter`);
  if (!/[a-z]/.test(password)) issues.push('memuat huruf kecil');
  if (!/[A-Z]/.test(password)) issues.push('memuat huruf besar');
  if (!/[0-9]/.test(password)) issues.push('memuat angka');
  return issues;
}

/* ───────────────────────── pelacak gagal login ───────────────────────── */

type AttemptRecord = { count: number; firstAt: number; lastAt: number; lockedUntil: number };

const globalForSecurity = globalThis as typeof globalThis & {
  __bmpLoginAttempts?: Map<string, AttemptRecord>;
};

const attempts: Map<string, AttemptRecord> =
  globalForSecurity.__bmpLoginAttempts ?? (globalForSecurity.__bmpLoginAttempts = new Map());

function normalizeIdentifier(email: string, ip: string) {
  return `${email.toLowerCase().slice(0, 180)}|${ip.slice(0, 64)}`;
}

function pruneAttempts(now: number) {
  for (const [key, rec] of attempts) {
    if (now - rec.lastAt > LOGIN_WINDOW_MS && rec.lockedUntil < now) attempts.delete(key);
  }
}

export type LoginGate = { ok: true } | { ok: false; retryAfterSeconds: number };

/** Kunci identitas masih terkunci? */
export function checkLoginGate(email: string, ip: string): LoginGate {
  const now = Date.now();
  pruneAttempts(now);
  const rec = attempts.get(normalizeIdentifier(email, ip));
  if (!rec) return { ok: true };
  if (rec.lockedUntil > now) {
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)) };
  }
  return { ok: true };
}

/** Catat kegagalan — bila ambil terlampaui, aktifkan kunci sementara. */
export function registerLoginFailure(email: string, ip: string) {
  const now = Date.now();
  const key = normalizeIdentifier(email, ip);
  const rec = attempts.get(key);
  if (!rec || now - rec.lastAt > LOGIN_WINDOW_MS) {
    attempts.set(key, { count: 1, firstAt: now, lastAt: now, lockedUntil: 0 });
    return;
  }
  rec.count += 1;
  rec.lastAt = now;
  if (rec.count >= LOGIN_MAX_FAILURES) {
    rec.lockedUntil = now + LOGIN_LOCKOUT_MS;
  }
}

/** Sukses login — hapus seluruh catatan identitas. */
export function clearLoginFailures(email: string, ip: string) {
  attempts.delete(normalizeIdentifier(email, ip));
}

/** Ambil IP klien dari header standar (dipakai di server action). */
export function clientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  return headers.get('x-real-ip')?.trim().slice(0, 64) || 'tidak-diketahui';
}
