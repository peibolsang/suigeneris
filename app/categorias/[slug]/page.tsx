import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArchiveHeader } from "@/components/archive-header";
import { ArticleCard } from "@/components/article-card";
import {
  categories,
  getArticlesByCategory,
  getCategoryFromSlug,
} from "@/lib/content";
import { createPageMetadata } from "@/lib/site-metadata";

export const dynamic = "force-static";
export const dynamicParams = false;

type CategoryPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export async function generateStaticParams() {
  return categories.map((category) => ({
    slug: category.slug,
  }));
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryFromSlug(slug);

  if (!category) {
    return {};
  }

  return {
    ...createPageMetadata({
      title: category.label,
      description: category.description,
      path: `/categorias/${category.slug}`,
    }),
    keywords: [category.label, "menswear", "historia del vestir"],
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const category = getCategoryFromSlug(slug);

  if (!category) {
    notFound();
  }

  const articles = await getArticlesByCategory(category.slug);

  return (
    <main className="pb-12 pt-8">
      <section className="panel p-6 md:p-8">
        <ArchiveHeader
          kicker={category.kicker}
          title={category.label}
          description={category.description}
        />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {articles.map((article, index) => (
            <ArticleCard
              key={article.slug}
              article={article}
              priority={index === 0}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
