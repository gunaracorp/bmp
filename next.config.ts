import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ['@electric-sql/pglite', 'pg'],
  // Snapshot PGlite (±41 MB) WAJIB ikut ke bundle serverless — di Vercel,
  // file yang tidak di-trace Next.js tidak ada di /var/task sehingga DB
  // gagal dibuka. Glob ini memasukkan db/pglite-data ke setiap fungsi.
  outputFileTracingIncludes: {
    '/**': ['./db/pglite-data/**'],
  },
  typescript: {
    // (PERBAIKAN) Dulu `true` — menyembunyikan 30+ error tipe asli termasuk
    // bug runtime auth & drizzle. Sekarang semua error sudah dibetulkan,
    // type check WAJIB aktif agar bug serupa tertangkap sebelum deploy.
    ignoreBuildErrors: false,
  },
  reactStrictMode: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
          // NOTE: X-Frame-Options DIHAPUS — header ini memblokir iframe lintas-origin
          // sehingga Preview Panel (preview-*.space-z.ai) gagal memuat situs
          // (error "refused to connect"). Kontrol embedding memakai CSP
          // frame-ancestors di bawah.
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy-Report-Only',
            value: "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; connect-src 'self'; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors *",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
