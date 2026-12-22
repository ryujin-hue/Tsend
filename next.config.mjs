/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export for Cloudflare Pages (`out/` directory).
  // Telegram requests are proxied via Cloudflare Pages Functions (`/api/telegram/[method]`)
  // or called directly from the browser when running without Functions.
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
