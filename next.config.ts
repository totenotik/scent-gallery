import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // <-- Добавлено это для Docker
  poweredByHeader: false,
  async headers() {
    if (process.env.NODE_ENV !== "production") return [];

    // Static Next.js pages use inline scripts for hydration.
    const policy = (store: boolean, staff = false) => {
      const scripts = store ? " https://mc.yandex.ru" : "";
      const maps = store
        ? " https://api-maps.yandex.ru https://*.api-maps.yandex.ru https://*.maps.yandex.com https://*.maps.yandex.ru https://*.maps.yandex.net https://yastatic.net"
        : "";
      const metrics = store
        ? scripts + " https://mc.yandex.com https://*.mc.yandex.ru"
        : "";
      return [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'" + scripts + maps,
        "connect-src 'self'" + metrics + maps,
        "script-src-attr 'none'",
        "style-src 'self' 'unsafe-inline'" + maps,
        "img-src 'self' data: blob:" +
          (store || staff ? " https://tile.openstreetmap.org" : "") +
          metrics +
          maps +
          (store ? " https://*.maps.yandex.com https://*.yandex.net" : ""),
        "font-src 'self' data:" + (store ? " https://yastatic.net" : ""),
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        store ? "frame-src https://mc.yandex.ru https://yandex.ru/map-widget/"
          : staff ? "frame-src https://yandex.ru/map-widget/v1/" : "frame-src 'none'",
        "frame-ancestors 'none'",
      ].join("; ");
    };
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: policy(false) },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "Strict-Transport-Security", value: "max-age=86400" },
        ],
      },
      {
        // The basket can open after client navigation from any admin document.
        source: "/admin/:path*",
        headers: [{ key: "Content-Security-Policy", value: policy(false, true) }],
      },
      {
        source: "/((?!admin|api|_next|media).*)",
        headers: [{ key: "Content-Security-Policy", value: policy(true) }],
      },
    ];
  },
  experimental: {
    serverActions: { bodySizeLimit: "9mb" },
    agentFeedback: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
