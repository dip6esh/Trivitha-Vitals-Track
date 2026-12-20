import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@trivitha/shared'],
  experimental: {
    // Reuse a page visited in the last 30 seconds. Saving, editing or switching profile refreshes it.
    staleTimes: { dynamic: 30, static: 180 },
  },
};

export default nextConfig;
