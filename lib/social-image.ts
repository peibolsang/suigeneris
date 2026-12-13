import { createHash } from "node:crypto";
import type { Region } from "sharp";

export const socialImageSize = { width: 1200, height: 630 };

export type SocialImage = { src: string; alt: string };

export type SocialCover = {
  slug: string;
  heroImage: string;
  heroAlt: string;
  socialImage?: SocialImage;
  socialCrop?: Region;
};

export function socialImageName({ slug, heroImage, socialImage, socialCrop }: SocialCover) {
  const version = createHash("sha256")
    .update(JSON.stringify([socialImage?.src ?? heroImage, socialCrop, socialImageSize]))
    .digest("hex")
    .slice(0, 12);

  return `${slug}-${version}.jpg`;
}
