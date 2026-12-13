import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { GeistSans } from "geist/font/sans";
import { GeistSerifRegular } from "geist/font/serif/regular";
import { SiteHeader } from "@/components/site-header";
import {
  agentSearch,
  getAbsoluteUrl,
  getArticleIndexUrl,
  getFeedUrl,
  getLlmsUrl,
  siteDescription,
  siteLanguage,
  siteName,
  siteOrigin,
} from "@/lib/site-metadata";
import "./globals.css";

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: siteName,
  description: siteDescription,
  url: getAbsoluteUrl("/"),
  inLanguage: siteLanguage,
  publisher: {
    "@type": "Organization",
    name: siteName,
    url: getAbsoluteUrl("/"),
  },
  hasPart: [
    {
      "@type": "DataFeed",
      name: "RSS Feed",
      url: getFeedUrl(),
    },
    {
      "@type": "DataFeed",
      name: "Article Index JSON",
      url: getArticleIndexUrl(),
    },
    {
      "@type": "DigitalDocument",
      name: "llms.txt",
      url: getLlmsUrl(),
    },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: {
    default: siteName,
    template: `%s | ${siteName}`,
  },
  description: siteDescription,
  other: Object.fromEntries(
    Object.entries(agentSearch).map(([key, value]) => [`agent:${key}`, value]),
  ),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" data-theme="light" className={`${GeistSans.variable} ${GeistSerifRegular.variable}`}>
      <body className="antialiased">
        <div className="relative mx-auto min-h-screen max-w-[1600px] px-4 pb-10 sm:px-6 lg:px-10">
          <SiteHeader />
          {children}
          <footer className="mt-24 border-t border-[var(--line-strong)] px-2 py-8 text-sm text-[var(--muted)]">
            <div className="grid gap-6 leading-relaxed md:grid-cols-2 md:gap-12">
              <div>
                <p className="font-sans text-[0.72rem] uppercase tracking-[0.28em] text-[var(--accent)]">
                  Sui géneris
                </p>
                <p className="mt-2 max-w-xl text-pretty">
                  Somos una publicación independiente y sin ánimo de lucro
                  dedicada a divulgar la cultura, la historia y el diseño de la
                  indumentaria masculina.
                </p>
              </div>
              <div className="max-w-xl md:justify-self-end">
                <p className="font-sans text-[0.72rem] uppercase tracking-[0.28em] text-[var(--accent)]">
                  Créditos de las imágenes
                </p>
                <p className="mt-2 text-pretty">
                  Los derechos sobre las imágenes pertenecen a sus respectivos
                  autores y titulares. Para solicitar la retirada de una imagen
                  o corregir su atribución, escríbenos a{" "}
                  <a
                    href="https://www.instagram.com/suigeneris.es/"
                    className="text-[var(--accent)] underline underline-offset-4 hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-4"
                  >
                    @suigeneris.es
                  </a>{" "}
                  en Instagram.
                </p>
              </div>
            </div>
          </footer>
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        <Analytics />
      </body>
    </html>
  );
}
