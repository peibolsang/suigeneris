export function markdownPath(path: string) {
  return path === "/" ? "/markdown/index" : `/markdown${path}`;
}

// Require an explicit Markdown preference. Browsers and wildcard clients get HTML.
export function prefersMarkdown(accept: string) {
  const ranges = accept.toLowerCase().split(",").map((part) => {
    const [type, ...parameters] = part.trim().split(/\s*;\s*/);
    const q = parameters.find((parameter) => parameter.startsWith("q="));
    const quality = q ? Number(q.slice(2)) : 1;
    return { type, quality: quality >= 0 && quality <= 1 ? quality : 0 };
  });
  const markdown = ranges.find((range) => range.type === "text/markdown");
  if (!markdown?.quality) return false;
  const html = ranges.find((range) => range.type === "text/html");
  if (html) {
    return markdown.quality > html.quality ||
      (markdown.quality === html.quality && ranges.indexOf(markdown) < ranges.indexOf(html));
  }
  const wildcard = ranges.find((range) => range.type === "text/*") ??
    ranges.find((range) => range.type === "*/*");
  return markdown.quality >= (wildcard?.quality ?? 0);
}
