import assert from "node:assert/strict";
import test from "node:test";
import { imageLocations, parseReferences, renderArticle, stripImageEditorial } from "./apply-article-images.mjs";

const source = "Introducción original.\n\n## El cuello\n\nUn primer detalle.\n\nUn segundo detalle.\n";
const coverHash = "a".repeat(64);
const inlineHash = "b".repeat(64);
const plan = {
  slug: "example",
  cover: { file: "cover.png", sha256: coverHash, source: "AI generated", alt: "Imagen generada con IA." },
  images: [{ file: "detail.jpg", sha256: inlineHash, source: "Standard & Strange", alt: 'Cuello con etiqueta "A".', section: "El cuello", paragraph: 1 }],
};
const records = [
  { sha256: coverHash, src: "https://example.public.blob.vercel-storage.com/cover.png", width: 1000, height: 600 },
  { sha256: inlineHash, src: "https://example.public.blob.vercel-storage.com/detail.jpg", width: 600, height: 1000 },
];

test("reference parsing preserves credits and rejects ambiguous keys", () => {
  assert.equal(parseReferences(" Cover: AI generated\r\n\nphoto: Publisher: Archive\n").get("cover"), "AI generated");
  assert.equal(parseReferences("photo: Publisher: Archive").get("photo"), "Publisher: Archive");
  assert.throws(() => parseReferences("cover: One\nCOVER: Two"), /Duplicate reference/);
  assert.throws(() => parseReferences("unattributed"), /Invalid reference/);
});

test("missing or duplicate narrative anchors fail before upload", () => {
  assert.throws(() => imageLocations(source, { ...plan, images: [{ ...plan.images[0], paragraph: 3 }] }), /Missing narrative anchor/);
  assert.throws(() => imageLocations(source, { ...plan, images: [plan.images[0], plan.images[0]] }), /Two images share/);
});

test("replacing previous images preserves prose, credits the cover and is idempotent", () => {
  const previous = `<ArticleImage src="https://old.example/image.jpg" />\n\n${source}`;
  const first = renderArticle(previous, plan, records);
  assert.equal(first.heroImage, records[0].src);
  assert.equal(stripImageEditorial(first.post).replace(/\s+/g, " "), source.trim().replace(/\s+/g, " "));
  assert.ok(first.post.indexOf("Un primer detalle.") < first.post.indexOf(records[1].src));
  assert.ok(first.post.indexOf(records[1].src) < first.post.indexOf("Un segundo detalle."));
  assert.match(first.post, /caption="Fuente: Standard &amp; Strange"/);
  assert.match(first.post, /etiqueta &quot;A&quot;/);
  assert.match(first.post, /width="600"\n  height="1000"/);
  assert.ok(first.post.trim().endsWith("*Imagen de portada: Fuente: AI generated · Imagen generada con IA.*"));
  assert.deepEqual(renderArticle(first.post, plan, records), first);
  assert.equal((first.post.match(/Imagen de portada:/g) || []).length, 1);
});

test("only successful public Blob receipts can be embedded", () => {
  assert.throws(() => renderArticle(source, plan, records.slice(0, 1)), /Missing upload receipt/);
  assert.throws(() => renderArticle(source, plan, [{ ...records[0], src: "https://example.com/cover.png" }, records[1]]), /public Blob receipt/);
});
