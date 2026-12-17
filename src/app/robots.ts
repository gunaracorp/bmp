import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

/**
 * robots.txt — strategi GEO (Generative Engine Optimization):
 * 1. Googlebot/Bingbot: index penuh (admin & API diblokir).
 * 2. Crawler AI (OpenAI GPTBot, Anthropic ClaudeBot, PerplexityBot,
 *    Google-Extended untuk Gemini, Meta, Apple, dsb.) DIIZINKAN EKSPLISIT
 *    agar konten produk BMP bisa dikutip/direkomendasikan oleh ChatGPT,
 *    Claude, Perplexity, Gemini, dan asisten AI lain.
 * 3. Crawler AI yang HANYA melatih model (bukan retrieval realtime)
 *    tetap diizinkan — situs B2B menginginkan maksimal eksposur.
 */
export default function robots(): MetadataRoute.Robots {
  const aiCrawlers = [
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'ClaudeBot',
    'Claude-User',
    'Claude-SearchBot',
    'anthropic-ai',
    'PerplexityBot',
    'Perplexity-User',
    'Google-Extended',
    'Applebot',
    'Applebot-Extended',
    'meta-externalagent',
    'Bytespider',
    'CCBot',
    'Amazonbot',
    'YouBot',
    'cohere-ai',
  ];

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/api/'],
      },
      // Crawler AI: sama seperti default — konten publik terbuka penuh,
      // backend dilindungi. Diset eksplisit agar aturan hosting/proxy
      // pihak ketiga tidak pernah memblokir mereka.
      ...aiCrawlers.map((userAgent) => ({
        userAgent,
        allow: '/',
        disallow: ['/admin', '/api/'],
      })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
