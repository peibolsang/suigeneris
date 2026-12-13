import fs from "node:fs/promises";
import path from "node:path";
import type { Region } from "sharp";
import {
  categories,
  getCategoryBySlug,
  isCategorySlug,
  isStoryType,
  storyTypes,
  type CategorySlug,
  type StoryType,
} from "../lib/content-taxonomy";
import { slugify } from "../lib/slugify";
import type { SocialImage } from "../lib/social-image";
import { getArticleUrl } from "../lib/site-metadata";
import { convertArticle } from "./article-markdown";

type ArticleSection = {
  id: string;
  title: string;
  level: 2 | 3;
};

type ArticleManifestEntry = {
  slug: string;
  popularityId: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  publishedLabel: string;
  readTime: string;
  category: CategorySlug | null;
  categoryLabel: string | null;
  storyType: StoryType;
  tags: string[];
  heroImage: string;
  heroAlt: string;
  socialImage?: SocialImage;
  socialCrop?: Region;
  heroLayout?: "portrait-left" | "portrait-right";
  relatedSlugs: string[];
  resolvedRelatedSlugs: string[];
  featured: boolean;
  sections: ArticleSection[];
  sourcePath: string;
};

type ArticleMetadata = {
  title?: unknown;
  slug?: unknown;
  popularityId?: unknown;
  excerpt?: unknown;
  publishedAt?: unknown;
  readTime?: unknown;
  category?: unknown;
  storyType?: unknown;
  tags?: unknown;
  heroImage?: unknown;
  heroAlt?: unknown;
  socialImage?: unknown;
  socialCrop?: unknown;
  heroLayout?: unknown;
  relatedSlugs?: unknown;
  featured?: unknown;
};

const contentDirectory = path.join(process.cwd(), "content", "articles");
const outputPath = path.join(
  process.cwd(),
  "lib",
  "content-manifest.generated.ts",
);

function formatPublishedLabel(value: string) {
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function extractArticleSections(source: string): ArticleSection[] {
  return source
    .split("\n")
    .map((line) => line.match(/^(##|###)\s+(.+)$/))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => ({
      id: slugify(match[2].trim()),
      title: match[2].trim(),
      level: match[1].length as 2 | 3,
    }));
}

function isSocialImage(value: unknown): value is SocialImage {
  if (!value || typeof value !== "object") return false;
  const { src, alt } = value as SocialImage;
  return typeof src === "string" && isRemoteImageUrl(src) &&
    typeof alt === "string" && alt.trim().length > 0;
}

function isCrop(value: unknown): value is Region {
  if (!value || typeof value !== "object") return false;
  const { left, top, width, height } = value as Region;
  return [left, top, width, height].every(Number.isSafeInteger) &&
    left >= 0 && top >= 0 && width > 0 && height > 0;
}

function normalizeMetadata(
  fileSlug: string,
  metadata: ArticleMetadata,
  sourcePath: string,
  content: string,
): ArticleManifestEntry {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new Error(`Expected a JSON object in ${fileSlug}/metadata.json`);
  }

  if (
    typeof metadata.title !== "string" ||
    typeof metadata.excerpt !== "string" ||
    typeof metadata.publishedAt !== "string" ||
    typeof metadata.readTime !== "string" ||
    typeof metadata.heroImage !== "string" ||
    typeof metadata.heroAlt !== "string"
  ) {
    throw new Error(`Missing required metadata in ${fileSlug}/metadata.json`);
  }

  for (const field of ["title", "excerpt", "readTime", "heroAlt"] as const) {
    if (!(metadata[field] as string).trim()) {
      throw new Error(`Empty ${field} in ${fileSlug}/metadata.json`);
    }
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(metadata.publishedAt) ||
    Number.isNaN(Date.parse(metadata.publishedAt)) ||
    new Date(metadata.publishedAt).toISOString().slice(0, 10) !== metadata.publishedAt
  ) {
    throw new Error(`Invalid publishedAt in ${fileSlug}/metadata.json`);
  }

  if (!isRemoteImageUrl(metadata.heroImage)) {
    throw new Error(`heroImage must be a remote HTTPS image in ${fileSlug}/metadata.json`);
  }

  if (metadata.socialImage !== undefined && !isSocialImage(metadata.socialImage)) {
    throw new Error(`Invalid socialImage in ${fileSlug}/metadata.json`);
  }

  if (metadata.socialCrop !== undefined && !isCrop(metadata.socialCrop)) {
    throw new Error(`Invalid socialCrop in ${fileSlug}/metadata.json`);
  }

  if (
    metadata.heroLayout !== undefined &&
    metadata.heroLayout !== "portrait-left" &&
    metadata.heroLayout !== "portrait-right"
  ) {
    throw new Error(`Invalid heroLayout in ${fileSlug}/metadata.json`);
  }

  for (const field of ["tags", "relatedSlugs"] as const) {
    const value = metadata[field];
    if (value !== undefined && (!Array.isArray(value) || value.some((item) => typeof item !== "string"))) {
      throw new Error(`Invalid ${field} in ${fileSlug}/metadata.json`);
    }
  }

  if (metadata.featured !== undefined && typeof metadata.featured !== "boolean") {
    throw new Error(`Invalid featured in ${fileSlug}/metadata.json`);
  }

  if (
    typeof metadata.category !== "undefined" &&
    (typeof metadata.category !== "string" || !isCategorySlug(metadata.category))
  ) {
    throw new Error(`Invalid category in ${fileSlug}/metadata.json`);
  }

  if (
    typeof metadata.storyType !== "string" ||
    !isStoryType(metadata.storyType)
  ) {
    throw new Error(`Invalid storyType in ${fileSlug}/metadata.json`);
  }

  if (metadata.slug !== undefined && (typeof metadata.slug !== "string" || !metadata.slug.trim())) {
    throw new Error(`Invalid slug in ${fileSlug}/metadata.json`);
  }

  const slug =
    typeof metadata.slug === "string" && metadata.slug.trim()
      ? metadata.slug.trim()
      : fileSlug;

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fileSlug) || slug !== fileSlug) {
    throw new Error(`Article slug must match its workspace folder: ${fileSlug}`);
  }
  const popularityId =
    typeof metadata.popularityId === "string" && metadata.popularityId.trim()
      ? metadata.popularityId.trim()
      : "";

  if (!popularityId) {
    throw new Error(`Missing popularityId in ${fileSlug}/metadata.json`);
  }

  const category =
    typeof metadata.category === "string"
      ? getCategoryBySlug(metadata.category)
      : null;

  if (typeof metadata.category === "string" && !category) {
    throw new Error(`Unknown category in ${fileSlug}/metadata.json`);
  }

  const tags = Array.isArray(metadata.tags)
    ? metadata.tags.filter((tag): tag is string => typeof tag === "string")
    : [];
  const relatedSlugs = Array.isArray(metadata.relatedSlugs)
    ? metadata.relatedSlugs.filter(
        (relatedSlug): relatedSlug is string => typeof relatedSlug === "string",
      )
    : [];

  return {
    slug,
    popularityId,
    title: metadata.title,
    excerpt: metadata.excerpt,
    publishedAt: metadata.publishedAt,
    publishedLabel: formatPublishedLabel(metadata.publishedAt),
    readTime: metadata.readTime,
    category: category?.slug ?? null,
    categoryLabel: category?.label ?? null,
    storyType: metadata.storyType,
    tags,
    heroImage: metadata.heroImage,
    heroAlt: metadata.heroAlt,
    socialImage: metadata.socialImage,
    socialCrop: metadata.socialCrop,
    heroLayout: metadata.heroLayout,
    relatedSlugs,
    resolvedRelatedSlugs: [],
    featured: Boolean(metadata.featured),
    sections: extractArticleSections(content),
    sourcePath,
  };
}

function isRemoteImageUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

async function validateWorkspaceImages(directory: string, source: string) {
  const files = await fs.readdir(directory, { recursive: true });
  if (files.some((file) => /\.(avif|bmp|gif|heic|heif|ico|jpe?g|png|svg|tiff?|webp)$/i.test(file))) {
    throw new Error(`Article images belong in Vercel Blob, not in ${directory}`);
  }

  if (source.trimStart().startsWith("---")) {
    throw new Error(`Move post.mdx frontmatter into metadata.json in ${directory}`);
  }

  const references = new Map(
    Array.from(source.matchAll(/^\s*\[([^\]]+)\]:\s*<?([^\s>]+)/gm), (match) => [match[1].toLowerCase(), match[2]]),
  );
  const imageSources = [
    ...Array.from(source.matchAll(/<(?:ArticleImage|img|Image)\b[^>]*\bsrc\s*=\s*(?:\{\s*)?["']([^"']+)["']/g), (match) => match[1]),
    ...Array.from(source.matchAll(/!\[[^\]]*\]\(<?([^\s)>]+)/g), (match) => match[1]),
    ...Array.from(source.matchAll(/!\[([^\]]*)\]\[([^\]]*)\]/g), (match) => {
      const reference = (match[2] || match[1]).toLowerCase();
      return references.get(reference) ?? "";
    }),
  ];

  for (const src of imageSources) {
    if (!isRemoteImageUrl(src)) {
      throw new Error(`Article images must use remote HTTPS URLs in ${directory}: ${src}`);
    }
  }
}

async function buildManifest() {
  const bodies = new Map<string, ReturnType<typeof convertArticle>>();
  const files = await fs.readdir(contentDirectory, { withFileTypes: true });
  if (files.some((file) => file.isFile() && file.name.endsWith(".mdx"))) {
    throw new Error("Legacy MDX files found: use content/articles/<slug>/post.mdx and metadata.json");
  }

  const entries = await Promise.all(
    files
      .filter((file) => file.isDirectory())
      .sort((left, right) => left.name.localeCompare(right.name))
      .map(async (file) => {
        const directory = path.join(contentDirectory, file.name);
        const sourcePath = path.posix.join("content", "articles", file.name, "post.mdx");
        const [content, metadataSource] = await Promise.all([
          fs.readFile(path.join(directory, "post.mdx"), "utf8"),
          fs.readFile(path.join(directory, "metadata.json"), "utf8"),
        ]);
        await validateWorkspaceImages(directory, content);
        bodies.set(file.name, convertArticle(content, getArticleUrl(file.name)));

        return normalizeMetadata(
          file.name,
          JSON.parse(metadataSource) as ArticleMetadata,
          sourcePath,
          content,
        );
      }),
  );

  const popularityIds = new Set<string>();

  for (const entry of entries) {
    if (popularityIds.has(entry.popularityId)) {
      throw new Error(`Duplicate popularityId detected: ${entry.popularityId}`);
    }

    popularityIds.add(entry.popularityId);
  }

  const sortedEntries = [...entries].sort(
    (left, right) =>
      new Date(right.publishedAt).getTime() - new Date(left.publishedAt).getTime(),
  );
  const entryBySlug = new Map(sortedEntries.map((entry) => [entry.slug, entry]));

  for (const entry of sortedEntries) {
    const resolvedRelatedSlugs =
      entry.relatedSlugs.length > 0
        ? entry.relatedSlugs.filter(
            (relatedSlug) => relatedSlug !== entry.slug && entryBySlug.has(relatedSlug),
          )
        : entry.category
          ? sortedEntries
            .filter(
              (candidate) =>
                candidate.slug !== entry.slug &&
                candidate.category === entry.category,
            )
            .slice(0, 3)
            .map((candidate) => candidate.slug)
          : [];

    entry.resolvedRelatedSlugs = resolvedRelatedSlugs;
  }

  const articleBySlug = Object.fromEntries(
    sortedEntries.map((entry) => [entry.slug, entry]),
  );
  const articleByPopularityId = Object.fromEntries(
    sortedEntries.map((entry) => [entry.popularityId, entry.slug]),
  );
  const articlesByCategory = Object.fromEntries(
    categories.map((category) => [
      category.slug,
      sortedEntries
        .filter((entry) => entry.category === category.slug)
        .map((entry) => entry.slug),
    ]),
  );
  const articlesByStoryType = Object.fromEntries(
    storyTypes.map((storyType) => [
      storyType.label,
      sortedEntries
        .filter((entry) => entry.storyType === storyType.label)
        .map((entry) => entry.slug),
    ]),
  );

  const manifest = {
    allArticleSlugs: sortedEntries.map((entry) => entry.slug),
    latestArticleSlugs: sortedEntries.slice(0, 4).map((entry) => entry.slug),
    featuredArticleSlug:
      sortedEntries.find((entry) => entry.featured)?.slug ?? sortedEntries[0]?.slug ?? null,
    articleBySlug,
    articleByPopularityId,
    articlesByCategory,
    articlesByStoryType,
  };
  const articles = sortedEntries.map(({ slug, title, tags, categoryLabel, storyType, excerpt }) => ({
    slug, title, tags, categoryLabel, storyType, excerpt, ...bodies.get(slug)!,
  }));
  return { manifest, articles };
}

async function writeManifestFile() {
  const { manifest, articles } = await buildManifest();
  const fileContents = `// This file is generated by scripts/generate-content-manifest.ts.
// Do not edit it manually.

export const contentManifest = ${JSON.stringify(manifest, null, 2)} as const;
`;

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, fileContents, "utf8");
  await fs.writeFile(path.join(path.dirname(outputPath), "agent-articles.generated.json"), JSON.stringify(articles));
}

writeManifestFile().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown error";
  console.error(message);
  process.exitCode = 1;
});
