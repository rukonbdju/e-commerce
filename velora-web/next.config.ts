import type { NextConfig } from 'next';
import { FILTER_KEYS } from './src/lib/filter-keys';

const nextConfig: NextConfig = {
  poweredByHeader: false,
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
