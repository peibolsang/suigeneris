import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArchiveHeader } from "@/components/archive-header";
import { ArchiveStoryRow } from "@/components/archive-story-row";
import {
  getArticlesByStoryType,
  getStoryTypeFromSlug,
  storyTypes,
} from "@/lib/content";
import { createPageMetadata } from "@/lib/site-metadata";

export const dynamic = "force-static";
export const dynamicParams = false;

type StoryTypePageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export async function generateStaticParams() {
  return storyTypes.map((storyType) => ({
    slug: storyType.slug,
  }));
}

export async function generateMetadata({
  params,
}: StoryTypePageProps): Promise<Metadata> {
  const { slug } = await params;
  const storyType = getStoryTypeFromSlug(slug);

  if (!storyType) {
    return {};
  }

  return {
    ...createPageMetadata({
      title: storyType.label,
      description: storyType.description,
      path: `/explorar/${storyType.slug}`,
    }),
    keywords: [storyType.label, "menswear", "archivo editorial"],
  };
}

export default async function StoryTypePage({ params }: StoryTypePageProps) {
  const { slug } = await params;
  const storyType = getStoryTypeFromSlug(slug);

  if (!storyType) {
    notFound();
  }

  const articles = await getArticlesByStoryType(storyType.label);

  return (
    <main className="pb-12 pt-8">
      <section className="panel p-6 md:p-8">
        <ArchiveHeader
          kicker="Explorar"
          title={storyType.label}
          description={storyType.description}
        />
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
