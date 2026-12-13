import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/",
        headers: [{
          key: "Link",
          value: [
            '</llms.txt>; rel="describedby"; type="text/plain"',
            '</articles.json>; rel="index"; type="application/json"',
            '</feed.xml>; rel="alternate"; type="application/rss+xml"',
            '</markdown/index>; rel="alternate"; type="text/markdown"',
          ].join(", "),
        }],
      },
      ...["/", "/lecturas", "/populares", "/explorar/:slug?", "/categorias/:slug", "/articulos/:slug"]
        .map((source) => ({ source, headers: [{ key: "Vary", value: "Accept" }] })),
    ];
  },
  async redirects() {
    return [
      { source: "/explorar/variantes", destination: "/explorar", permanent: true },
      { source: "/explorar/opinion", destination: "/explorar", permanent: true },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "unsplash.com",
      },
      {
        protocol: "https",
        hostname: "**.public.blob.vercel-storage.com",
      },
    ],
  },
};

export default nextConfig;
