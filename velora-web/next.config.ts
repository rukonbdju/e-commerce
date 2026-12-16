import type { NextConfig } from 'next';
import { FILTER_KEYS } from './src/lib/filter-keys';
import { securityHeaders } from './src/lib/security-headers';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    {
      source: '/:path*',
      headers: securityHeaders({
        apiUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1',
        imageUrl: process.env.NEXT_PUBLIC_IMAGEKIT_URL,
        development: process.env.NODE_ENV === 'development',
      }),
    },
  ],
  rewrites: async () => ({
    // Reading the query makes a route dynamic. A separate one for filters keeps the plain
    // category pages cached.
    beforeFiles: FILTER_KEYS.map((key) => ({
      source: '/categories/:slug',
      has: [{ type: 'query', key }],
      destination: '/categories/:slug/filtered',
    })),
    afterFiles: [],
    fallback: [],
  }),
};

export default nextConfig;
