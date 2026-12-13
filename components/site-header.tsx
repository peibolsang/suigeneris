import Image from "next/image";
import Link from "next/link";
import {
  categories,
  getFeaturedArticleSlug,
  storyTypes,
} from "@/lib/content";
import { SiteNavigation } from "@/components/site-navigation";

export async function SiteHeader() {
  const featuredArticleSlug = await getFeaturedArticleSlug();
  const categoryLinks = categories.map((category) => ({
    label: category.label,
    href: `/categorias/${category.slug}`,
  }));
  const storyTypeLinks = storyTypes.map((storyType) => ({
    label: storyType.label,
    href: `/explorar/${storyType.slug}`,
  }));
  const navigationGroups = [
    {
      label: "Estilos",
      items: categoryLinks,
    },
    {
      label: "Explorar",
      items: storyTypeLinks,
    },
    {
      label: "Lecturas",
      items: [
        {
          label: "Todo",
          href: "/lecturas",
        },
        {
          label: "Destacada",
          href: featuredArticleSlug ? `/articulos/${featuredArticleSlug}` : "/",
        },
        {
          label: "Lo último",
          href: "/#ultimas-historias",
        },
        {
          label: "Lo + popular",
          href: "/populares",
        },
      ],
    },
  ];

  return (
    <header className="relative flex flex-col items-center gap-1 pt-4 md:gap-2">
      <Link
        href="/"
        className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <Image
          src="/logo-golondrina.png"
          alt="Sui géneris"
          width={1536}
          height={1024}
          sizes="(min-width: 768px) 196px, 180px"
          preload
          className="aspect-2/1 w-45 object-cover mix-blend-multiply contrast-110 md:w-49"
        />
      </Link>
      <SiteNavigation groups={navigationGroups} />
    </header>
  );
}
