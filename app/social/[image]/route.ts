import sharp from "sharp";
import { contentManifest } from "@/lib/content-manifest.generated";
import { socialImageName, socialImageSize, type SocialCover } from "@/lib/social-image";

export const dynamic = "force-static";
export const dynamicParams = false;

const covers = new Map<string, SocialCover>(
  Object.values(contentManifest.articleBySlug).map((article) => [
    socialImageName(article),
    article,
  ]),
);

export function generateStaticParams() {
  return Array.from(covers.keys(), (image) => ({ image }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ image: string }> },
) {
  const { image } = await params;
  const cover = covers.get(image);
  if (!cover) return new Response(null, { status: 404 });

  const url = new URL(cover.socialImage?.src ?? cover.heroImage);
  if (
    url.protocol !== "https:" ||
    !(url.hostname.endsWith(".public.blob.vercel-storage.com") ||
      url.hostname === "images.unsplash.com" || url.hostname === "unsplash.com")
  ) {
    throw new Error(`Unsupported cover host for ${cover.slug}`);
  }

  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error(`Cover for ${cover.slug} returned HTTP ${response.status}`);
  }

  const photo = sharp(await response.arrayBuffer()).autoOrient();
  if (cover.socialCrop) photo.extract(cover.socialCrop);
  const jpeg = await photo
    .resize({ ...socialImageSize, position: "north" })
    .flatten({ background: "#F4F1EA" })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();

  return new Response(new Uint8Array(jpeg), {
    headers: { "Content-Type": "image/jpeg" },
  });
}
