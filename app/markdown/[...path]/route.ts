import sitemap from "@/app/sitemap";
import articles from "@/lib/agent-articles.generated.json";
import { getPopularArticles } from "@/lib/article-popularity";
import {
  categories,
  getAllArticles,
  storyTypes,
  type ArticleCatalogEntry,
} from "@/lib/content";
import {
  agentSearch,
  getAbsoluteUrl,
  getArticleIndexUrl,
  getArticleUrl,
  getCategoryUrl,
  getStoryTypeUrl,
  siteDescription,
  siteLanguage,
  siteName,
} from "@/lib/site-metadata";

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await sitemap()).map(({ url }) => {
    const path = new URL(url).pathname.slice(1) || "index";
    return { path: path.split("/") };
  });
}

function listing(title: string, entries: ArticleCatalogEntry[]) {
  const links = entries.map(({ title, slug, publishedAt }) =>
    `- [${title}](${getArticleUrl(slug)}) — ${publishedAt}`,
  );
  return `# ${title}\n\n${links.join("\n") || "Todavía no hay lecturas."}`;
}

async function pageContent([section, slug]: string[]) {
  const catalog = await getAllArticles();
  switch (section) {
    case "index":
      return [
        `# ${siteName}`,
        siteDescription,
        `[Lecturas](${getAbsoluteUrl("/lecturas")}) · [Explorar](${getAbsoluteUrl("/explorar")}) · [Lo + popular](${getAbsoluteUrl("/populares")}) · [Índice JSON](${getArticleIndexUrl()})`,
        "## Categorías",
        categories.map(({ label, slug }) => `- [${label}](${getCategoryUrl(slug)})`).join("\n"),
        `#${listing("Archivo", catalog)}`,
      ].join("\n\n");
    case "articulos": {
      const article = catalog.find((entry) => entry.slug === slug);
      const body = articles.find((entry) => entry.slug === slug);
      if (!article || !body) return;
      return [
        `# ${article.title}`,
        `[${siteName}](${getArticleUrl(slug)}) · ${article.publishedAt} · ${article.storyType}`,
        article.excerpt,
        `![${article.heroAlt}](${article.heroImage})`,
        body.markdown,
      ].join("\n\n");
    }
    case "lecturas":
      return listing("Lecturas", catalog);
    case "populares":
      return listing("Lo + popular", await getPopularArticles());
    case "categorias": {
      const category = categories.find((entry) => entry.slug === slug);
      if (category) return listing(category.label, catalog.filter((entry) => entry.category === slug));
      return;
    }
    case "explorar": {
      if (!slug) {
        return "# Explorar\n\n" + storyTypes.map(({ label, slug, description }) =>
          `- [${label}](${getStoryTypeUrl(slug)}) — ${description}`,
        ).join("\n");
      }
      const type = storyTypes.find((entry) => entry.slug === slug);
      if (type) return listing(type.label, catalog.filter((entry) => entry.storyType === type.label));
    }
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  const content = await pageContent(path);
  if (!content) return new Response(null, { status: 404 });

  const canonical = getAbsoluteUrl(path[0] === "index" ? "/" : `/${path.join("/")}`);
  const frontMatter = [
    "---",
    `canonical: ${JSON.stringify(canonical)}`,
    `language: ${siteLanguage}`,
    "agent:",
    ...Object.entries(agentSearch).map(([key, value]) => `  ${key}: ${JSON.stringify(value)}`),
    "---",
  ].join("\n");
  return new Response(`${frontMatter}\n\n${content.trimEnd()}\n`, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Language": siteLanguage,
      "Vary": "Accept",
      "Link": `<${canonical}>; rel="canonical"`,
    },
  });
}
