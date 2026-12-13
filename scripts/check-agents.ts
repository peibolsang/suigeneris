import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { contentManifest } from "../lib/content-manifest.generated";
import { markdownPath } from "../lib/markdown-negotiation";

const origin = new URL(process.argv[2] ?? "http://localhost:3000").origin;

async function get(path: string, type: string, status = 200, accept = type) {
  const response = await fetch(origin + path, {
    headers: { Accept: accept },
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, status, path + " " + accept + " returned " + response.status);
  if (status === 200) {
    const actual = response.headers.get("content-type");
    assert.ok(actual?.startsWith(type), path + " expected " + type + ", received " + actual);
  }
  return { headers: response.headers, body: await response.text() };
}

async function check() {
  const [robots, sitemap, rss, catalog, llms, home] = await Promise.all([
    get("/robots.txt", "text/plain"),
    get("/sitemap.xml", "application/xml"),
    get("/feed.xml", "application/rss+xml"),
    get("/articles.json", "application/json"),
    get("/llms.txt", "text/plain"),
    get("/", "text/html", 200, "*/*"),
  ]);
  assert.match(robots.body, /Content-Signal: search=yes, ai-input=yes, ai-train=no/);
  const { site, resources, articles } = JSON.parse(catalog.body);
  const base = new URL(site.url).origin;
  assert.ok(robots.body.includes("Sitemap: " + base + "/sitemap.xml"));
  assert.ok(llms.body.includes(resources.search));
  assert.ok(home.body.includes('name="agent:endpoint" content="' + resources.search + '"'));
  for (const resource of ["/feed.xml", "/llms.txt", "/articles.json"]) {
    assert.ok(home.headers.get("link")?.includes(resource), resource);
  }

  const paths = Array.from(sitemap.body.matchAll(/<loc>(.*?)<\/loc>/g), ([, url]) => {
    assert.equal(new URL(url).origin, base);
    return new URL(url).pathname;
  });
  assert.equal(articles.length, contentManifest.allArticleSlugs.length);
  for (const slug of contentManifest.allArticleSlugs) {
    const path = "/articulos/" + slug;
    assert.ok(paths.includes(path));
    assert.ok(rss.body.includes("<link>" + base + path + "</link>"));
    assert.ok(articles.some((a: { url: string; markdown: string }) =>
      a.url === base + path && a.markdown === base + markdownPath(path)));
  }

  let missingVary = 0;
  let homeSize = 0;
  async function checkPage(path: string, i: number) {
    const first = i % 2 ? "text/html" : "text/markdown";
    const second = i % 2 ? "text/markdown" : "text/html";
    const a = await get(path, first);
    const b = await get(path, second);
    const [html, md] = i % 2 ? [a, b] : [b, a];
    if (!html.headers.get("vary")?.toLowerCase().split(/,\s*/).includes("accept")) missingVary++;
    assert.ok(md.headers.get("vary")?.toLowerCase().split(/,\s*/).includes("accept"), path);
    assert.ok(html.body.includes('type="text/markdown" href="' + base + markdownPath(path) + '"'), path);
    assert.ok(md.body.includes("canonical: " + JSON.stringify(base + path)), path);
    assert.ok(md.body.includes("endpoint: " + JSON.stringify(resources.search)), path);
    assert.doesNotMatch(md.body, /<ArticleImage|<PullQuote|<script|__next_f/);
    if (path === "/") homeSize = Buffer.byteLength(md.body);
    if (path.startsWith("/articulos/")) {
      const slug = path.split("/")[2];
      const source = await readFile("content/articles/" + slug + "/post.mdx", "utf8");
      assert.equal(md.body.match(/^!\[/gm)?.length, (source.match(/<ArticleImage/g)?.length ?? 0) + 1, path);
      assert.equal(md.body.match(/^##+ /gm)?.length, source.match(/^##+ /gm)?.length, path);
      assert.ok(html.body.includes('<article class="article-body">'), path);
    }
  }
  for (let i = 0; i < paths.length; i += 4) {
    await Promise.all(paths.slice(i, i + 4).map(checkPage));
  }
  await get("/", "text/html", 200, "text/markdown;q=0, text/html");
  await get("/articulos/no-existe-000", "text/markdown", 404);
  await get("/.well-known/search", "text/markdown", 400);
  const empty = await get("/.well-known/search?q=zzzzzzxyz", "text/markdown");
  assert.match(empty.body, /No se encontraron/);
  for (const [q, slug] of [["ferrocarril", "ferrocarril-ropa-de-trabajo"], ["denim japones", "denim-japones-y-mito-americano"]]) {
    const result = await get("/.well-known/search?q=" + encodeURIComponent(q), "text/markdown");
    assert.ok(result.body.split("\n")[2]?.includes("/articulos/" + slug), q);
  }
  console.log({ origin, pages: paths.length, articles: articles.length, homepageMarkdownBytes: homeSize, htmlWithoutVaryAccept: missingVary });
}

check().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
