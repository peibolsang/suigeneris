import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import sharp from "sharp";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const formats = {
  jpeg: ["jpg", "image/jpeg"],
  png: ["png", "image/png"],
  webp: ["webp", "image/webp"],
  gif: ["gif", "image/gif"],
  avif: ["avif", "image/avif"],
};

function isInside(parent, target) {
  const relative = path.relative(parent, target);
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

export async function prepareImages(slug, files) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug ?? "")) {
    throw new Error("Provide --slug with the article workspace slug (lowercase words separated by hyphens).");
  }
  if (!files.length) {
    throw new Error("Provide image paths outside the repository or in its ignored temp/<slug>/ staging directory.");
  }

  const root = await fs.realpath(projectRoot);
  const workspace = path.join(root, "content", "articles", slug);
  if (await fs.realpath(workspace) !== workspace || !(await fs.stat(workspace)).isDirectory()) {
    throw new Error("Create a regular article workspace directory before uploading images.");
  }

  const images = [];
  for (const input of files) {
    const inputPath = path.resolve(input);
    const source = await fs.realpath(inputPath);
    if (isInside(root, source) || isInside(root, inputPath)) {
      const staging = path.join(root, "temp", slug);
      const ignored = spawnSync("git", ["check-ignore", "--quiet", "--", path.relative(root, source)], { cwd: root });
      if (!isInside(staging, inputPath) || !isInside(staging, source) || ignored.status !== 0) {
        throw new Error("Keep images outside the repository or in the matching Git-ignored temp/<slug>/ staging directory.");
      }
    }
    const stats = await fs.stat(source);
    if (!stats.isFile() || stats.size === 0 || stats.size > 25 * 1024 * 1024) {
      throw new Error("Each input must be a nonempty image file of at most 25 MiB.");
    }
    const body = await fs.readFile(source);
    let info;
    try {
      info = await sharp(body).metadata();
    } catch {
      throw new Error(`Cannot decode image: ${path.basename(input)}`);
    }
    const format = info.format === "heif" && info.compression === "av1" ? "avif" : info.format;
    const encoding = formats[format];
    if (!encoding || !info.width || !info.height) {
      throw new Error("Supported image formats: JPEG, PNG, WebP, GIF and AVIF. Convert other formats outside the repository.");
    }
    const sha256 = createHash("sha256").update(body).digest("hex");
    images.push({
      body,
      asset: {
        originalName: path.basename(input),
        sha256,
        pathname: `suigeneris/articles/${slug}/${sha256}.${encoding[0]}`,
        contentType: encoding[1],
        bytes: body.length,
        width: info.autoOrient?.width ?? info.width,
        height: info.autoOrient?.height ?? info.height,
      },
    });
  }
  return { workspace, images };
}

export async function uploadImages(prepared, client, token) {
  const manifestPath = path.join(prepared.workspace, "assets.json");
  let manifest = { version: 1, images: [] };
  try {
    manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw new Error("Cannot read assets.json. Fix it before uploading more images.");
    }
  }
  if (
    manifest?.version !== 1 ||
    !Array.isArray(manifest.images) ||
    manifest.images.some((image) => !image || !/^[a-f0-9]{64}$/.test(image.sha256) || typeof image.src !== "string")
  ) {
    throw new Error("Invalid assets.json. Expected version 1 and an images array.");
  }

  const uploaded = [];
  for (const { body, asset } of prepared.images) {
    let blob;
    try {
      blob = await client.head(asset.pathname, { token });
    } catch (error) {
      if (!(error instanceof client.BlobNotFoundError)) {
        throw new Error("Cannot access Vercel Blob. Check BLOB_READ_WRITE_TOKEN and network access; completed uploads remain in assets.json.");
      }
      try {
        blob = await client.put(asset.pathname, body, {
          token,
          access: "public",
          addRandomSuffix: false,
          allowOverwrite: false,
          contentType: asset.contentType,
        });
      } catch {
        throw new Error("Vercel Blob upload failed. Check that the store is public and credentials are valid. Retry the same command; completed uploads are reusable.");
      }
    }

    const url = new URL(blob.url);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".public.blob.vercel-storage.com")) {
      throw new Error("The upload must return a public Vercel Blob URL for embedding in articles.");
    }
    const record = { ...asset, src: blob.url };
    const existing = manifest.images.findIndex((image) => image.sha256 === asset.sha256);
    if (existing === -1) {
      manifest.images.push(record);
    } else {
      manifest.images[existing] = record;
    }
    // Persist each successful URL so a partially failed batch can be resumed.
    const temporaryPath = `${manifestPath}.${process.pid}.tmp`;
    await fs.writeFile(temporaryPath, `${JSON.stringify(manifest, null, 2)}\n`);
    await fs.rename(temporaryPath, manifestPath);
    uploaded.push(record);
  }
  return uploaded;
}

async function main() {
  const { values, positionals } = parseArgs({
    options: {
      slug: { type: "string" },
      "dry-run": { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
    allowPositionals: true,
  });
  if (values.help) {
    console.log("Usage: npm run images:upload -- --slug <workspace-slug> [--dry-run] <image-path> [...paths]\nJPEG, PNG, WebP, GIF, AVIF; max 25 MiB per file. Use external files or the matching Git-ignored temp/<slug>/ directory.\nDry run validates all inputs without credentials, network calls or writes.\nUploads use BLOB_READ_WRITE_TOKEN from the environment or this app's .env.local.\nPublic URLs are saved incrementally in content/articles/<slug>/assets.json. Existing hash-addressed blobs are reused.");
    return;
  }
  const prepared = await prepareImages(values.slug, positionals);
  if (values["dry-run"]) {
    console.log(JSON.stringify({ dryRun: true, images: prepared.images.map(({ asset }) => asset) }, null, 2));
    return;
  }

  try {
    process.loadEnvFile(path.join(projectRoot, ".env.local"));
  } catch (error) {
    if (error.code !== "ENOENT") throw new Error("Cannot load the application's .env.local file.");
  }
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error("Set BLOB_READ_WRITE_TOKEN in this application's .env.local or environment.");
  const client = await import("@vercel/blob");
  console.log(JSON.stringify({ images: await uploadImages(prepared, client, token) }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : "Image upload failed.");
    process.exitCode = 1;
  });
}
