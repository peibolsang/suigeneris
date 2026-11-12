import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { prepareImages, uploadImages } from "./upload-article-images.mjs";

async function fixture(t: TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "suigeneris-images-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const image = path.join(directory, "photograph.jpg");
  // Deliberately mismatched extension: upload encoding must follow the bytes.
  await sharp({ create: { width: 12, height: 8, channels: 3, background: "#8c7251" } }).png().toFile(image);
  return { directory, image };
}

function fakeBlobClient() {
  class BlobNotFoundError extends Error {}
  const objects = new Map<string, { url: string }>();
  const writes: { pathname: string; body: Buffer; options: Record<string, unknown> }[] = [];
  return {
    BlobNotFoundError,
    writes,
    async head(pathname: string) {
      if (!objects.has(pathname)) throw new BlobNotFoundError();
      return objects.get(pathname);
    },
    async put(pathname: string, body: Buffer, options: Record<string, unknown>) {
      assert.equal(options.access, "public");
      assert.equal(options.allowOverwrite, false);
      assert.equal(options.addRandomSuffix, false);
      const blob = { url: `https://test.public.blob.vercel-storage.com/${pathname}` };
      objects.set(pathname, blob);
      writes.push({ pathname, body, options });
      return blob;
    },
  };
}

test("detects actual image format and dimensions without writing a receipt", async (t) => {
  const { image, directory } = await fixture(t);
  const prepared = await prepareImages("g1-leather-jacket", [image]);
  const { asset } = prepared.images[0];
  assert.equal(asset.contentType, "image/png");
  assert.equal(asset.width, 12);
  assert.equal(asset.height, 8);
  assert.match(asset.pathname, /\/g1-leather-jacket\/[a-f0-9]{64}\.png$/);
  assert.deepEqual((await fs.readdir(directory)).sort(), ["photograph.jpg"]);
});

test("rejects repository images, including symlinks from outside the repository", async (t) => {
  const { directory } = await fixture(t);
  const localImage = new URL("../public/logo.png", import.meta.url);
  const symlink = path.join(directory, "linked.png");
  await fs.symlink(localImage, symlink);
  await assert.rejects(prepareImages("g1-leather-jacket", [symlink]), /outside the repository/);
});

test("accepts only the matching ignored staging directory and rejects escaping symlinks", async (t) => {
  const { image } = await fixture(t);
  const staging = await fs.mkdtemp(fileURLToPath(new URL("../temp/g1-leather-jacket/upload-test-", import.meta.url)));
  t.after(() => fs.rm(staging, { recursive: true, force: true }));
  const staged = path.join(staging, "photo.png");
  await fs.copyFile(image, staged);
  const prepared = await prepareImages("g1-leather-jacket", [staged]);
  assert.equal(prepared.images[0].asset.originalName, "photo.png");
  await assert.rejects(prepareImages("m65-legado-civil", [staged]), /matching Git-ignored/);
  const escaped = path.join(staging, "escaped.png");
  await fs.symlink(new URL("../public/logo.png", import.meta.url), escaped);
  await assert.rejects(prepareImages("g1-leather-jacket", [escaped]), /matching Git-ignored/);
});

test("rejects invalid images and traversal slugs before any upload", async (t) => {
  const { directory, image } = await fixture(t);
  const invalid = path.join(directory, "bad.png");
  await fs.writeFile(invalid, "not an image");
  await assert.rejects(prepareImages("g1-leather-jacket", [image, invalid]), /Cannot decode/);
  await assert.rejects(prepareImages("../outside", [image]), /workspace slug/);
});

test("retries reuse hash-addressed uploads and keep only remote receipt data", async (t) => {
  const { directory, image } = await fixture(t);
  const prepared = await prepareImages("g1-leather-jacket", [image]);
  prepared.workspace = directory;
  const client = fakeBlobClient();
  const first = await uploadImages(prepared, client, "fake-token");
  const second = await uploadImages(prepared, client, "fake-token");
  assert.deepEqual(first, second);
  assert.equal(client.writes.length, 1);
  const receiptSource = await fs.readFile(path.join(directory, "assets.json"), "utf8");
  assert.equal(JSON.parse(receiptSource).images.length, 1);
  assert.ok(!receiptSource.includes(directory));
  assert.ok(!receiptSource.includes("fake-token"));
  assert.ok(first[0].src.startsWith("https://test.public.blob.vercel-storage.com/"));
});

test("preserves completed receipts when a later upload fails", async (t) => {
  const { directory, image } = await fixture(t);
  const another = path.join(directory, "other.png");
  await sharp({ create: { width: 10, height: 10, channels: 3, background: "#123456" } }).png().toFile(another);
  const prepared = await prepareImages("g1-leather-jacket", [image, another]);
  prepared.workspace = directory;
  const client = fakeBlobClient();
  const originalPut = client.put;
  client.put = async (...args: Parameters<typeof originalPut>) => {
    if (client.writes.length) throw new Error("sensitive provider error");
    return originalPut(...args);
  };
  await assert.rejects(uploadImages(prepared, client, "fake-token"), /Retry the same command/);
  const receipt = JSON.parse(await fs.readFile(path.join(directory, "assets.json"), "utf8"));
  assert.equal(receipt.images.length, 1);
  assert.equal(receipt.images[0].sha256, prepared.images[0].asset.sha256);
});

test("does not upload when a receipt is malformed or credentials are rejected", async (t) => {
  const { directory, image } = await fixture(t);
  const prepared = await prepareImages("g1-leather-jacket", [image]);
  prepared.workspace = directory;
  const client = fakeBlobClient();
  await fs.writeFile(path.join(directory, "assets.json"), "broken JSON");
  await assert.rejects(uploadImages(prepared, client, "fake-token"), /Cannot read assets.json/);
  await fs.unlink(path.join(directory, "assets.json"));
  client.head = async () => { throw new Error("sensitive provider error"); };
  await assert.rejects(uploadImages(prepared, client, "fake-token"), /Cannot access Vercel Blob/);
  assert.equal(client.writes.length, 0);
});
