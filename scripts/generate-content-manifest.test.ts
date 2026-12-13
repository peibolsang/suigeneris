import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(new URL("./generate-content-manifest.ts", import.meta.url));
const loaderPath = fileURLToPath(new URL("../node_modules/tsx/dist/loader.mjs", import.meta.url));
const metadata = {
  title: "Prueba editorial",
  popularityId: "stable-identity",
  excerpt: "Una descripción concreta.",
  publishedAt: "2026-10-18",
  readTime: "4 min",
  storyType: "Historia",
  heroImage: "https://test.public.blob.vercel-storage.com/cover.jpg",
  heroAlt: "Descripción de la portada.",
};

async function fixture(t: TestContext) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "suigeneris-content-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const workspace = path.join(root, "content", "articles", "an-article");
  await fs.mkdir(workspace, { recursive: true });
  await fs.writeFile(path.join(workspace, "metadata.json"), JSON.stringify(metadata));
  await fs.writeFile(path.join(workspace, "post.mdx"), "## Historia documentada\n\nUn texto.\n");
  return { root, workspace };
}

function generate(root: string) {
  return spawnSync(process.execPath, ["--import", loaderPath, scriptPath], { cwd: root, encoding: "utf8" });
}

test("generates an article catalog and sections from workspace pairs", async (t) => {
  const { root } = await fixture(t);
  const result = generate(root);
  assert.equal(result.status, 0, result.stderr);
  const generated = await fs.readFile(path.join(root, "lib", "content-manifest.generated.ts"), "utf8");
  assert.match(generated, /content\/articles\/an-article\/post.mdx/);
  assert.match(generated, /historia-documentada/);
  assert.match(generated, /"category": null/);
});

test("preserves the portrait layout and rejects unknown cover layouts", async (t) => {
  const { root, workspace } = await fixture(t);
  const file = path.join(workspace, "metadata.json");
  for (const heroLayout of ["portrait-left", "portrait-right"]) {
    await fs.writeFile(file, JSON.stringify({ ...metadata, heroLayout }));
    const result = generate(root);
    assert.equal(result.status, 0, result.stderr);
    const output = await fs.readFile(path.join(root, "lib", "content-manifest.generated.ts"), "utf8");
    assert.ok(output.includes(`"heroLayout": "${heroLayout}"`));
  }
  await fs.writeFile(file, JSON.stringify({ ...metadata, heroLayout: "unknown" }));
  assert.match(generate(root).stderr, /Invalid heroLayout/);
});

test("validates optional social photos and crop coordinates", async (t) => {
  const { root, workspace } = await fixture(t);
  const file = path.join(workspace, "metadata.json");
  const socialImage = { src: metadata.heroImage, alt: "Detalle de la tela" };
  const socialCrop = { left: 0, top: 31, width: 800, height: 420 };
  await fs.writeFile(file, JSON.stringify({ ...metadata, socialImage, socialCrop }));
  const result = generate(root);
  assert.equal(result.status, 0, result.stderr);
  const output = await fs.readFile(path.join(root, "lib", "content-manifest.generated.ts"), "utf8");
  assert.match(output, /"alt": "Detalle de la tela"/);
  assert.match(output, /"top": 31/);

  for (const patch of [
    { socialImage: { ...socialImage, alt: " " } },
    { socialImage: { ...socialImage, src: "/local.jpg" } },
    { socialCrop: { ...socialCrop, left: -1 } },
    { socialCrop: { ...socialCrop, height: 0 } },
  ]) {
    await fs.writeFile(file, JSON.stringify({ ...metadata, ...patch }));
    assert.match(generate(root).stderr, /Invalid social(Image|Crop)/);
  }
});

test("rejects missing post bodies rather than silently dropping articles", async (t) => {
  const { root, workspace } = await fixture(t);
  await fs.unlink(path.join(workspace, "post.mdx"));
  assert.notEqual(generate(root).status, 0);
});

test("rejects metadata that would corrupt article identity or ordering", async (t) => {
  const { root, workspace } = await fixture(t);
  for (const patch of [{ slug: "another-slug" }, { slug: 42 }, { publishedAt: "2026-02-30" }, { tags: [42] }, { featured: "false" }]) {
    await fs.writeFile(path.join(workspace, "metadata.json"), JSON.stringify({ ...metadata, ...patch }));
    assert.notEqual(generate(root).status, 0, JSON.stringify(patch));
  }
});

test("rejects articles without a valid Explorar subsection", async (t) => {
  const { root, workspace } = await fixture(t);
  for (const storyType of [undefined, "Variantes", "Opinión"]) {
    await fs.writeFile(path.join(workspace, "metadata.json"), JSON.stringify({ ...metadata, storyType }));
    assert.match(generate(root).stderr, /Invalid storyType/);
  }
});

test("rejects duplicate popularity identities", async (t) => {
  const { root, workspace } = await fixture(t);
  await fs.cp(workspace, path.join(root, "content", "articles", "another-article"), { recursive: true });
  const result = generate(root);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Duplicate popularityId/);
});

test("rejects local cover URLs, inline images, and image binaries", async (t) => {
  const { root, workspace } = await fixture(t);
  await fs.writeFile(path.join(workspace, "metadata.json"), JSON.stringify({ ...metadata, heroImage: "/local.jpg" }));
  assert.match(generate(root).stderr, /heroImage must be a remote/);
  await fs.writeFile(path.join(workspace, "metadata.json"), JSON.stringify(metadata));
  for (const body of ['<ArticleImage src="/photo.jpg" alt="Detalle" caption="Detalle" />', "![Detalle](./photo.jpg)", "![Detalle][photo]\n\n[photo]: /local.jpg"]) {
    await fs.writeFile(path.join(workspace, "post.mdx"), body);
    assert.match(generate(root).stderr, /remote HTTPS/);
  }
  await fs.writeFile(path.join(workspace, "post.mdx"), "Texto.");
  await fs.writeFile(path.join(workspace, "PHOTO.JPG"), "image bytes");
  assert.match(generate(root).stderr, /images belong in Vercel Blob/);
});

test("accepts relative text links while rejecting legacy flat files and frontmatter", async (t) => {
  const { root, workspace } = await fixture(t);
  await fs.writeFile(path.join(workspace, "post.mdx"), "[Fuente][source]\n\n[source]: /lecturas\n");
  assert.equal(generate(root).status, 0);
  await fs.writeFile(path.join(workspace, "post.mdx"), "---\ntitle: duplicated\n---\nTexto.");
  assert.match(generate(root).stderr, /frontmatter/);
  await fs.writeFile(path.join(root, "content", "articles", "legacy.mdx"), "Texto.");
  assert.match(generate(root).stderr, /Legacy MDX/);
});
