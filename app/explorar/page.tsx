import type { Metadata } from "next";
import { StoryTypeRow } from "@/components/story-type-row";
import { getStoryTypeSummaries } from "@/lib/content";
import { createPageMetadata } from "@/lib/site-metadata";

export const dynamic = "force-static";

export const metadata: Metadata = createPageMetadata({
  title: "Explorar",
  description:
    "Explora el archivo de Sui géneris por tipo de lectura, desde guías para reconocer tejidos hasta historias de prendas y marcas.",
  path: "/explorar",
});

export default async function ExplorePage() {
  const storyTypeSummaries = await getStoryTypeSummaries();

  return (
    <main className="pb-12 pt-8">
      <section className="panel p-6 md:p-8">
        <div className="max-w-4xl">
          <p className="container-label">Explorar</p>
          <p className="mt-3 max-w-3xl text-lg leading-[1.65] tracking-[-0.01em] text-[var(--muted)]">
            Aprende a distinguir tejidos, descubre de dónde viene una prenda,
            conoce a quienes la hicieron famosa o busca ideas para llevarla.
          </p>
        </div>

        <div className="mt-8 border-t border-[var(--line)]" />

        <div className="mt-5">
          {storyTypeSummaries.map((storyType) => (
            <StoryTypeRow
              key={storyType.slug}
              label={storyType.label}
              description={storyType.description}
              href={`/explorar/${storyType.slug}`}
              articleCount={storyType.articleCount}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
