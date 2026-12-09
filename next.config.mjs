/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [{ source: '/docs/:path*', destination: 'https://teklrn-docs.vercel.app/docs/:path*' }];
  },
};

export default nextConfig;
