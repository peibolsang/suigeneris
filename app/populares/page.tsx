import type { Metadata } from "next";
import { ArchiveHeader } from "@/components/archive-header";
import { ArchiveStoryRow } from "@/components/archive-story-row";
import { getPopularArticles } from "@/lib/article-popularity";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Lo + popular",
  description:
    "Las lecturas más visitadas de Sui géneris, ordenadas por popularidad real.",
  path: "/populares",
});

export default async function PopularArticlesPage() {
  const popularArticles = await getPopularArticles();

  return (
    <main className="pb-12 pt-8">
      <section className="panel p-6 md:p-8">
        <ArchiveHeader kicker="Lecturas" title="Lo + popular" />
        <div className="[&>article:first-child]:pt-0">
          {popularArticles.length > 0 ? (
            popularArticles.map((article, index) => (
              <ArchiveStoryRow
                key={article.slug}
                article={article}
                priority={index < 2}
              />
            ))
          ) : (
            <p className="py-5 text-[1.04rem] leading-[1.6] tracking-[-0.01em] text-[var(--muted)]">
              Todavía no hay suficientes lecturas registradas para construir
              este archivo.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
