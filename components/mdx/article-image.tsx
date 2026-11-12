import Image, { type ImageProps } from "next/image";

type ArticleImageProps = {
  src: string;
  alt: string;
  caption: string;
  width?: ImageProps["width"];
  height?: ImageProps["height"];
};

export function ArticleImage({ src, alt, caption, width, height }: ArticleImageProps) {
  const imageWidth = Number(width);
  const imageHeight = Number(height);
  const hasDimensions = imageWidth > 0 && imageHeight > 0;

  return (
    <figure className="mb-10 mt-10 overflow-hidden border border-[var(--line)] bg-white p-3 shadow-[var(--shadow)] first:mt-0">
      <div
        className={hasDimensions ? "relative mx-auto max-w-full" : "relative aspect-[16/10] overflow-hidden"}
        style={hasDimensions ? {
          aspectRatio: `${imageWidth} / ${imageHeight}`,
          width: `min(${imageWidth}px, ${48 * imageWidth / imageHeight}rem)`,
        } : undefined}
      >
        <Image
          src={src}
          alt={alt}
          fill
          sizes="(max-width: 1024px) 100vw, 900px"
          className={hasDimensions ? "object-contain" : "object-cover"}
        />
      </div>
      <figcaption className="px-2 pb-1 pt-4 text-sm leading-[1.45] tracking-normal text-[var(--muted)]">
        {caption}
      </figcaption>
    </figure>
  );
}
