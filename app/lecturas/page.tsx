import type { Metadata } from "next";
import { ArchiveHeader } from "@/components/archive-header";
import { ArchiveStoryRow } from "@/components/archive-story-row";
import { getAllArticles } from "@/lib/content";
import { createPageMetadata } from "@/lib/site-metadata";

export const dynamic = "force-static";

export const metadata: Metadata = createPageMetadata({
  title: "Lecturas",
  description:
    "Todo el archivo de Sui géneris reunido en orden cronológico, de lo más reciente a lo más antiguo.",
  path: "/lecturas",
});

export default async function ReadingsPage() {
  const articles = await getAllArticles();

  return (
    <main className="pb-12 pt-8">
      <section className="panel p-6 md:p-8">
        <ArchiveHeader kicker="Lecturas" title="Todo" />
        <div className="[&>article:first-child]:pt-0">
          {articles.map((article, index) => (
            <ArchiveStoryRow
              key={article.slug}
              article={article}
              priority={index < 2}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
