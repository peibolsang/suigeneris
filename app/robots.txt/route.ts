import { getAbsoluteUrl, siteOrigin } from "@/lib/site-metadata";

export const dynamic = "force-static";

export function GET() {
  return new Response(`User-agent: *
Allow: /
Content-Signal: search=yes, ai-input=yes, ai-train=no

Host: ${siteOrigin}
Sitemap: ${getAbsoluteUrl("/sitemap.xml")}
`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
