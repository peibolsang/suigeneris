import type { Metadata } from "next";
import { markdownPath } from "./markdown-negotiation";
import { socialImageName, socialImageSize, type SocialCover } from "./social-image";

export const siteName = "Sui géneris";
export const siteDescription =
  "Revista editorial sobre historia del menswear, tejidos, íconos del vestir y cultura visual.";
export const siteLanguage = "es-ES";
export const siteLocale = "es_ES";

const configuredOrigin =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.SITE_URL?.trim();
// Older deployments still set SITE_URL to the original Vercel alias.
export const siteOrigin =
  !configuredOrigin || new URL(configuredOrigin).hostname === "suigeneris-one.vercel.app"
    ? "https://suigeneris.es"
    : configuredOrigin;

export function getAbsoluteUrl(path = "/") {
  return new URL(path, siteOrigin).toString();
}

export function getArticleUrl(slug: string) {
  return getAbsoluteUrl(`/articulos/${slug}`);
}

export function getCategoryUrl(slug: string) {
  return getAbsoluteUrl(`/categorias/${slug}`);
}

export function getStoryTypeUrl(slug: string) {
  return getAbsoluteUrl(`/explorar/${slug}`);
}

export function getFeedUrl() {
  return getAbsoluteUrl("/feed.xml");
}

export function getArticleIndexUrl() {
  return getAbsoluteUrl("/articles.json");
}

export function getLlmsUrl() {
  return getAbsoluteUrl("/llms.txt");
}

export { markdownPath };

export const agentSearch = {
  endpoint: `${getAbsoluteUrl("/.well-known/search")}?q={query}`,
  method: "GET",
  instructions: "Busca por palabras clave en español. Los resultados incluyen extractos y enlaces a los artículos originales.",
  documentation: getLlmsUrl(),
};

type CreatePageMetadataOptions = {
  title: string;
  description: string;
  path: string;
  cover?: SocialCover;
  keywords?: string[];
  openGraphType?: "website" | "article";
  publishedTime?: string;
};

export function createPageMetadata({
  title,
  description,
  path,
  cover,
  keywords,
  openGraphType = "website",
  publishedTime,
}: CreatePageMetadataOptions): Metadata {
  const canonical = getAbsoluteUrl(path);
  const image = {
    url: getAbsoluteUrl(cover ? `/social/${socialImageName(cover)}` : "/sui-generis.jpg"),
    alt:
      cover?.socialImage?.alt ??
      cover?.heroAlt ??
      "Parche de piel con el logotipo de Sui géneris, una golondrina y el lema «Cultura del vestir masculino».",
  };
  const images = [{ ...image, ...socialImageSize, type: "image/jpeg" }];
  if (!cover) {
    images.push({
      url: getAbsoluteUrl("/sui-generis-square.jpg"),
      alt: image.alt,
      width: 800,
      height: 800,
      type: "image/jpeg",
    });
  }

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical,
      types: {
        "application/rss+xml": getFeedUrl(),
        "text/markdown": getAbsoluteUrl(markdownPath(path)),
      },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName,
      locale: siteLocale,
      type: openGraphType,
      images,
      ...(publishedTime ? { publishedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
