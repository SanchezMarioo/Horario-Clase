const isProd = process.env.NODE_ENV === 'production';

function getClerkFapiOrigin() {
  const pubKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '';
  const parts = pubKey.split('_');
  if (parts.length < 3) return '';
  try {
    const host = Buffer.from(parts.slice(2).join('_'), 'base64')
      .toString('utf8')
      .replace(/\$$/, '')
      .trim();
    return /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : '';
  } catch {
    return '';
  }
}

const clerkFapiOrigin = getClerkFapiOrigin();
const clerkHosts = (
  clerkFapiOrigin ? [clerkFapiOrigin] : ['https://*.clerk.accounts.dev']
).join(' ');

// '/' usa ISR (revalidate = 300), por lo que se omiten nonces dinámicos por petición en
// script-src y style-src para preservar el cacheado estático en CDN.
const scriptSrc = [
  "'self'",
  "'unsafe-inline'",
  ...(isProd ? [] : ["'unsafe-eval'"]),
  clerkHosts,
  'https://challenges.cloudflare.com',
].join(' ');

const cspDirectives = [
  "default-src 'self'",
  `script-src ${scriptSrc}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${clerkHosts} https://img.clerk.com https://lh3.googleusercontent.com`,
  "font-src 'self'",
  `connect-src 'self' ${clerkHosts} https://clerk-telemetry.com`,
  `frame-src 'self' ${clerkHosts} https://challenges.cloudflare.com`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
];

if (isProd) {
  cspDirectives.push('upgrade-insecure-requests');
}

const contentSecurityPolicy = cspDirectives.join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    const securityHeaders = [
      {
        key: 'X-Content-Type-Options',
        value: 'nosniff',
      },
      {
        key: 'X-Frame-Options',
        value: 'DENY',
      },
      {
        key: 'X-XSS-Protection',
        value: '0',
      },
      {
        key: 'Referrer-Policy',
        value: 'strict-origin-when-cross-origin',
      },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=()',
      },
      {
        key: 'Cross-Origin-Opener-Policy',
        value: 'same-origin-allow-popups',
      },
      {
        key: 'Cross-Origin-Resource-Policy',
        value: 'same-origin',
      },
      {
        key: 'Content-Security-Policy',
        value: contentSecurityPolicy,
      },
    ];

    if (isProd) {
      securityHeaders.push({
        key: 'Strict-Transport-Security',
        value: 'max-age=63072000; includeSubDomains; preload',
      });
    }

    return [
      {
        source: '/fonts/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
