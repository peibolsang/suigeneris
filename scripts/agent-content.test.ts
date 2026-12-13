import assert from "node:assert/strict";
import { test } from "node:test";
import { createSearchIndex } from "../lib/article-search";
import { markdownPath, prefersMarkdown } from "../lib/markdown-negotiation";
import { convertArticle } from "./article-markdown";

test("Markdown preserves headings, captions, quotes and absolute citations without JSX", () => {
  const { markdown, text } = convertArticle(
    [
      "## Historia",
      '<ArticleImage src="https://example.org/a.jpg" alt="Un tren" caption="Foto de Ana &amp; Luis." />',
      "<PullQuote>\n  Una *frase*.\n</PullQuote>",
      "Fin con [fuente](/lecturas).",
    ].join("\n\n"),
    "https://example.org/articulos/uno",
  );
  assert.match(markdown, /^## Historia/);
  assert.ok(markdown.includes("![Un tren](https://example.org/a.jpg)"));
  assert.ok(markdown.includes("Foto de Ana & Luis."));
  assert.ok(markdown.includes("> Una *frase*."));
  assert.ok(markdown.endsWith("Fin con [fuente](https://example.org/lecturas).\n"));
  assert.doesNotMatch(markdown, /ArticleImage|PullQuote/);
  assert.ok(text.includes("Una frase."));
  assert.doesNotMatch(text, /https:/);
});

test("Markdown must be explicitly preferred over HTML", () => {
  for (const accept of ["", "*/*", "text/*", "text/html,*/*", "text/markdown;q=0",
    "text/markdown;q=0.1, text/html", "text/html, text/markdown", "text/markdownx"]) {
    assert.equal(prefersMarkdown(accept), false, accept);
  }
  for (const accept of ["text/markdown", "TEXT/MARKDOWN; charset=utf-8",
    "text/html;q=0.5,text/markdown", "text/markdown, */*"]) {
    assert.equal(prefersMarkdown(accept), true, accept);
  }
  assert.equal(markdownPath("/"), "/markdown/index");
  assert.equal(markdownPath("/articulos/test"), "/markdown/articulos/test");
});

test("search ranks title and tag matches above body text and ignores accents", () => {
  const base = {
    slug: "uno", title: "Japón", tags: [], excerpt: "Historia de la ropa",
    categoryLabel: "Workwear", storyType: "Iconos", text: "Denim japonés",
  };
  const search = createSearchIndex([
    base,
    { ...base, slug: "dos", text: "", tags: ["Denim japonés"] },
    { ...base, slug: "tres", title: "Denim japonés" },
    ...Array.from({ length: 10 }, (_, i) => ({ ...base, slug: String(i) })),
  ]);
  assert.deepEqual(search("DENIM japones").slice(0, 3).map((a) => a.slug), ["tres", "dos", "uno"]);
  assert.equal(search("workwear").length, 10);
  assert.deepEqual(search("denim inexistente"), []);
  assert.deepEqual(search("  "), []);
});
