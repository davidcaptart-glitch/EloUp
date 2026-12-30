/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // EloUp has no server: every page is a static file and all data lives on the device.
  output: "export",
  trailingSlash: true,
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  images: { unoptimized: true },
};

export default nextConfig;
