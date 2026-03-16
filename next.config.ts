import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Next.js 15+ moved this out of experimental
  serverExternalPackages: ['pdf-parse', 'bcryptjs', 'exifr'],
  images: {
    remotePatterns: [],
  },
}

export default nextConfig
