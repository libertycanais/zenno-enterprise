/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Workspace packages ship raw TS source (no pre-build step), so Next must
  // transpile them itself. Only packages apps/web actually imports.
  transpilePackages: ["@zenno/ui", "@zenno/shared"],
};

export default nextConfig;
