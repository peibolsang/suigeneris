import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArticleCard } from "@/components/article-card";
import { ArticleToc } from "@/components/article-toc";
import { ArticleViewTracker } from "@/components/article-view-tracker";
import {
  createArticleTrackingToken,
  type PopularitySnapshot,
} from "@/lib/article-popularity";
import {
  formatDate,
  getAllArticles,
  getArticleBySlug,
  getCategoryFromSlug,
  getRelatedArticles,
} from "@/lib/content";
import {
  createPageMetadata,
  getAbsoluteUrl,
  getArticleUrl,
  getCategoryUrl,
  siteLanguage,
  siteName,
} from "@/lib/site-metadata";

export const dynamic = "force-static";
export const dynamicParams = false;

const heroLayouts = {
  default: {
    frame: "",
    image: "object-top blur-[1px]",
    overlay: "bg-[linear-gradient(180deg,color-mix(in_srgb,var(--berme-color-canvas-deep)_52%,transparent),color-mix(in_srgb,var(--berme-color-canvas-deep)_94%,transparent))]",
    text: "w-full",
  },
  "portrait-left": {
    frame: "max-md:h-72",
    image: "object-[left_62%]",
    overlay: "bg-linear-to-b from-transparent from-55% to-[var(--berme-color-canvas)] md:bg-linear-to-r md:from-20% md:via-[var(--berme-color-canvas-deep)]/75 md:via-45% md:to-[var(--berme-color-canvas-deep)]/90",
    text: "w-full pt-56 md:ml-auto md:w-[56%] md:pt-0",
  },
  "portrait-right": {
    frame: "max-md:h-72 md:left-auto md:w-[60%]",
    image: "object-[right_25%]",
    overlay: "bg-linear-to-b from-transparent from-55% to-[var(--berme-color-canvas)] md:bg-linear-to-l md:from-45% md:via-[var(--berme-color-canvas)]/80 md:via-75%",
    text: "w-full pt-56 md:w-[54%] md:pt-0",
  },
};

type ArticlePageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export async function generateStaticParams() {
  const articles = await getAllArticles();

  return articles.map((article) => ({
    slug: article.slug,
  }));
}

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    return {};
  }

  return {
    ...createPageMetadata({
      title: article.metadata.title,
      description: article.metadata.excerpt,
      path: `/articulos/${article.metadata.slug}`,
      images: [article.metadata.heroImage],
      keywords: [
        ...article.metadata.tags,
        article.metadata.storyType,
        article.metadata.categoryLabel ?? "",
      ].filter(Boolean),
      openGraphType: "article",
      publishedTime: article.metadata.publishedAt,
    }),
  };
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  const hero = heroLayouts[article.metadata.heroLayout ?? "default"];
  const relatedArticles = await getRelatedArticles(article.metadata);
  const trackingToken = createArticleTrackingToken(article.metadata.popularityId);
  const articleUrl = getArticleUrl(article.metadata.slug);
  const category = article.metadata.category
    ? getCategoryFromSlug(article.metadata.category)
    : null;
  const breadcrumbItems = [
    {
      position: 1,
      name: siteName,
      item: getAbsoluteUrl("/"),
    },
    ...(category
      ? [
          {
            position: 2,
            name: category.label,
            item: getCategoryUrl(category.slug),
          },
        ]
      : []),
    {
      position: category ? 3 : 2,
      name: article.metadata.title,
      item: articleUrl,
    },
  ];
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: article.metadata.title,
      description: article.metadata.excerpt,
      image: [getAbsoluteUrl(article.metadata.heroImage)],
      datePublished: article.metadata.publishedAt,
      dateModified: article.metadata.publishedAt,
      inLanguage: siteLanguage,
      mainEntityOfPage: articleUrl,
      articleSection: article.metadata.categoryLabel ?? article.metadata.storyType,
      keywords: article.metadata.tags,
      author: {
        "@type": "Organization",
        name: siteName,
        url: getAbsoluteUrl("/"),
      },
      publisher: {
        "@type": "Organization",
        name: siteName,
        url: getAbsoluteUrl("/"),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbItems.map((item) => ({
        "@type": "ListItem",
        position: item.position,
        name: item.name,
        item: item.item,
      })),
    },
  ];
  const popularitySnapshot: PopularitySnapshot = trackingToken
    ? {
        enabled: true,
        tracked: false,
        popularRank: null,
        isPopular: false,
      }
    : {
        enabled: false,
        tracked: false,
        popularRank: null,
        isPopular: false,
      };

  return (
    <main className="pb-16 pt-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <section className="panel overflow-hidden">
        <header
          data-theme="dark"
          className="relative isolate flex min-h-[26rem] items-end overflow-hidden bg-[var(--berme-color-canvas)] px-5 py-8 text-[var(--berme-color-ink)] md:min-h-[28rem] md:px-10 md:py-12 lg:min-h-[30rem]"
        >
          <div className={`pointer-events-none absolute inset-0 -z-10 ${hero.frame}`}>
            <Image
              src={article.metadata.heroImage}
              alt={article.metadata.heroAlt}
              fill
              preload
              sizes="(max-width: 1600px) 100vw, 1520px"
              className={`object-cover ${hero.image}`}
            />
            <div
              aria-hidden="true"
              className={`absolute inset-0 ${hero.overlay}`}
            />
          </div>
          <div className={hero.text}>
            <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.1em] text-[var(--berme-color-reading-ink)] sm:gap-3 sm:tracking-[0.2em] [&_span]:text-inherit">
              <span className="font-sans">{formatDate(article.metadata.publishedAt)}</span>
              <span aria-hidden="true" className="font-sans">
                •
              </span>
              <span className="font-sans">{article.metadata.readTime}</span>
              <ArticleViewTracker
                articleId={article.metadata.popularityId}
                trackingToken={trackingToken}
                initialSnapshot={popularitySnapshot}
              />
            </div>
            <h1 className="mt-4 max-w-5xl font-display text-[clamp(2rem,1.25rem+3.9vw,5rem)] font-normal leading-[1.04] tracking-[-0.035em] text-balance">
              {article.metadata.title}
            </h1>
            <p className="mt-4 max-w-[64ch] font-sans text-lg leading-snug tracking-[-0.01em] text-balance text-[var(--berme-color-reading-ink)] md:mt-5 md:text-[clamp(1.25rem,1.6vw,1.5rem)]">
              {article.metadata.excerpt}
            </p>
          </div>
        </header>

        <div className="grid gap-10 px-5 py-6 md:px-8 md:py-8 xl:grid-cols-[minmax(0,1fr)_18rem]">
          <article className="article-body">{article.content}</article>
          <aside className="space-y-6">
            <ArticleToc sections={article.sections} />
          </aside>
        </div>
      </section>

      <section className="mt-8 panel p-5 md:p-6">
        <div className="mb-6 flex items-end justify-between gap-4 border-b border-[var(--line)] pb-4">
          <div>
            <p className="eyebrow">Lecturas relacionadas</p>
            <h2 className="mt-2 font-display text-5xl leading-none tracking-[-0.05em]">
              Sigue el hilo ...
            </h2>
          </div>
        </div>
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {relatedArticles.map((relatedArticle) => (
            <ArticleCard
              key={relatedArticle.slug}
              article={relatedArticle}
              variant="compact"
            />
          ))}
        </div>
      </section>
    </main>
  );
}
