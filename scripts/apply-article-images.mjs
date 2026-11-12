import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { prepareImages, uploadImages } from "./upload-article-images.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
export const sha256 = (value) => createHash("sha256").update(value).digest("hex");

export function parseReferences(text) {
  const references = new Map();
  for (const line of text.split(/\r?\n/).filter((line) => line.trim())) {
    const match = line.match(/^([^:]+):\s*(.+)$/);
    if (!match) throw new Error(`Invalid reference line: ${line}`);
    const key = match[1].trim().toLowerCase();
    if (references.has(key)) throw new Error(`Duplicate reference: ${key}`);
    references.set(key, match[2].trim());
  }
  return references;
}

export function stripImageEditorial(post) {
  return post.replace(/<ArticleImage\b[\s\S]*?\/>/g, "")
    .replace(/^\*Imagen de portada: Fuente: .+\*\s*$/gm, "")
    .trim();
}

export function imageLocations(post, plan) {
  const blocks = stripImageEditorial(post).split(/\n\s*\n/);
  const locations = new Map();
  let section = "__intro__";
  let paragraph = 0;
  for (const [index, block] of blocks.entries()) {
    if (block.startsWith("## ")) {
      section = block.slice(3).trim();
      paragraph = 0;
    } else if (!/^(?:<|#|>|[-*] |```)/.test(block)) {
      paragraph++;
      for (const image of plan.images) {
        if (image.section === section && image.paragraph === paragraph) {
          if (locations.has(index)) throw new Error(`Two images share an anchor in ${plan.slug}`);
          locations.set(index, image);
        }
      }
    }
  }
  if (locations.size !== plan.images.length) {
    const found = new Set([...locations.values()].map((image) => image.file));
    throw new Error(`Missing narrative anchor in ${plan.slug}: ${plan.images.filter((image) => !found.has(image.file)).map((image) => image.file).join(", ")}`);
  }
  return { blocks, locations };
}

const attribute = (text) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const credit = (image) => `Fuente: ${image.source}${/^AI generat/i.test(image.source) ? " · Imagen generada con IA" : ""}`;

export function renderArticle(post, plan, records) {
  const { blocks, locations } = imageLocations(post, plan);
  const assets = new Map(records.map((asset) => [asset.sha256, asset]));
  const receipt = (image) => {
    const asset = assets.get(image.sha256);
    if (!asset) throw new Error(`Missing upload receipt for ${plan.slug}/${image.file}`);
    const url = new URL(asset.src);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".public.blob.vercel-storage.com")) throw new Error("Expected a public Blob receipt");
    return asset;
  };
  const hero = receipt(plan.cover);
  const output = blocks.flatMap((block, index) => {
    const image = locations.get(index);
    if (!image) return [block];
    const asset = receipt(image);
    return [block, `<ArticleImage\n  src="${attribute(asset.src)}"\n  alt="${attribute(image.alt)}"\n  caption="${attribute(credit(image))}"\n  width="${asset.width}"\n  height="${asset.height}"\n/>`];
  });
  output.push(`*Imagen de portada: ${credit(plan.cover)}.*`);
  return { post: `${output.join("\n\n")}\n`, heroImage: hero.src, heroAlt: plan.cover.alt };
}

async function prepareArticle(slug) {
  const workspace = path.join(root, "content/articles", slug);
  const staging = path.join(root, "temp", slug);
  const plan = JSON.parse(await fs.readFile(path.join(workspace, "image-plan.json"), "utf8"));
  if (plan.version !== 1 || plan.slug !== slug) throw new Error(`Invalid image plan for ${slug}`);
  const referencesText = await fs.readFile(path.join(staging, "references.txt"), "utf8");
  if (sha256(referencesText) !== plan.referencesSha256) throw new Error(`References changed: review the image plan for ${slug}`);
  const references = parseReferences(referencesText);
  const images = [plan.cover, ...plan.images, ...plan.excluded];
  const names = images.map((image) => image.file);
  if (new Set(names).size !== names.length || names.some((name) => path.basename(name) !== name)) throw new Error(`Duplicate or unsafe image names for ${slug}`);
  const staged = (await fs.readdir(staging)).filter((name) => !name.startsWith(".") && name !== "references.txt").sort();
  if (JSON.stringify([...names].sort()) !== JSON.stringify(staged)) throw new Error(`Unaccounted staging files for ${slug}`);
  const prepared = await prepareImages(slug, names.map((name) => path.join(staging, name)));
  for (const [index, image] of images.entries()) {
    if (image.sha256 !== prepared.images[index].asset.sha256 || references.get(image.referenceKey) !== image.source) throw new Error(`Image or credit changed: review ${slug}/${image.file}`);
    if (image !== plan.cover && !image.reason) throw new Error(`Missing editorial reason for ${slug}/${image.file}`);
    if (image === plan.cover || plan.images.includes(image)) {
      if (!image.alt?.trim()) throw new Error(`Missing alt text for ${slug}/${image.file}`);
    }
  }
  const post = await fs.readFile(path.join(workspace, "post.mdx"), "utf8");
  imageLocations(post, plan);
  const metadata = JSON.parse(await fs.readFile(path.join(workspace, "metadata.json"), "utf8"));
  return { workspace, plan, prepared, post, metadata };
}

async function main() {
  const { values } = parseArgs({ options: { slug: { type: "string" }, upload: { type: "boolean", default: false }, apply: { type: "boolean", default: false } } });
  if (values.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values.slug)) throw new Error("Invalid article slug");
  const slugs = values.slug ? [values.slug] : (await fs.readdir(path.join(root, "temp"), { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  // Validate the complete batch, including anchors, hashes and credits, before any network calls.
  const articles = [];
  for (const slug of slugs) articles.push(await prepareArticle(slug));
  console.log(`Validated ${articles.length} articles, ${articles.reduce((count, article) => count + article.prepared.images.length, 0)} images.`);
  if (!values.upload && !values.apply) return;
  let client;
  let token;
  if (values.upload) {
    try { process.loadEnvFile(path.join(root, ".env.local")); } catch (error) { if (error.code !== "ENOENT") throw new Error("Cannot load .env.local"); }
    token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) throw new Error("Missing BLOB_READ_WRITE_TOKEN");
    client = await import("@vercel/blob");
  }
  for (const article of articles) {
    const { workspace, plan, prepared, post, metadata } = article;
    const records = values.upload ? await uploadImages(prepared, client, token) : JSON.parse(await fs.readFile(path.join(workspace, "assets.json"), "utf8")).images;
    const rendered = renderArticle(post, plan, records);
    // Do not overwrite edits made while the batch was uploading.
    if (await fs.readFile(path.join(workspace, "post.mdx"), "utf8") !== post || JSON.stringify(JSON.parse(await fs.readFile(path.join(workspace, "metadata.json"), "utf8"))) !== JSON.stringify(metadata)) throw new Error(`Article changed during processing: ${plan.slug}`);
    await fs.writeFile(path.join(workspace, "post.mdx"), rendered.post);
    await fs.writeFile(path.join(workspace, "metadata.json"), `${JSON.stringify({ ...metadata, heroImage: rendered.heroImage, heroAlt: rendered.heroAlt }, null, 2)}\n`);
    const rows = [[plan.cover, "Portada"], ...plan.images.map((image) => [image, `${image.section === "__intro__" ? "Introducción" : image.section}, párrafo ${image.paragraph}`]), ...plan.excluded.map((image) => [image, "Excluida del cuerpo"])];
    await fs.writeFile(path.join(workspace, "image-plan.md"), `# Imágenes del artículo\n\nCréditos transcritos de references.txt; no constituyen una verificación de licencia. La portada tiene su crédito al final del artículo.\n\n${rows.map(([image, role]) => `- **${image.file}** — ${role}. ${image.reason || "Portada indicada por el usuario."} Crédito: ${image.source}. SHA-256: ${image.sha256}.`).join("\n")}\n${plan.unusedReferences.length ? `\nReferencias sin archivo correspondiente: ${plan.unusedReferences.join(", ")}.\n` : ""}`);
    console.log(`${plan.slug}: ${prepared.images.length} uploaded/verified, ${plan.images.length} inline, cover credited.`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error(error instanceof Error ? error.message : "Image batch failed"); process.exitCode = 1; });
}
