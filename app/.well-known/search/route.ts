import articles from "@/lib/agent-articles.generated.json";
import { createSearchIndex } from "@/lib/article-search";
import { getArticleUrl, siteLanguage } from "@/lib/site-metadata";

const search = createSearchIndex(articles);

function markdown(text: string, status = 200) {
  return new Response(`${text}\n`, {
    status,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Language": siteLanguage,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

export function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query || query.length > 200 || !/[\p{L}\p{N}]/u.test(query)) {
    return markdown("Indica una búsqueda de 1 a 200 caracteres en el parámetro q.", 400);
  }
  const label = query.replace(/\s+/g, " ").replace(/[^\p{L}\p{M}\p{N} .,'’¿?¡!\-]/gu, "");
  const hits = search(query);
  const results = hits.map(({ title, slug, excerpt }) => {
    const snippet = excerpt.length > 320 ? `${excerpt.slice(0, 319)}…` : excerpt;
    return `## [${title}](${getArticleUrl(slug)})\n\n${snippet}`;
  });
  return markdown(`# Search results for: "${label}"\n\n${results.join("\n\n") || "No se encontraron artículos."}`);
}
