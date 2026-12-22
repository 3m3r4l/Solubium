/** @type {import('next').NextConfig} */
const isDocker = process.env.DOCKER_BUILD === "1";
const isStaticExport =
  process.env.STATIC_EXPORT === "1" || process.env.NETLIFY === "true";

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  ...(isStaticExport
    ? {
        output: "export",
        trailingSlash: true,
      }
    : isDocker
    ? {
        output: "standalone",
      }
    : {}),
  ...(!isStaticExport
    ? {
        async headers() {
          return [
            {
              source: "/(.*)",
              headers: [
                { key: "X-Frame-Options", value: "DENY" },
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "X-DNS-Prefetch-Control", value: "on" },
                {
                  key: "Referrer-Policy",
                  value: "strict-origin-when-cross-origin",
                },
                { key: "X-XSS-Protection", value: "1; mode=block" },
                {
                  key: "Permissions-Policy",
                  value: "camera=(), microphone=(), geolocation=()",
                },
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=31536000; includeSubDomains",
                },
              ],
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;
