import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { repoPath } from "./repo-path";

const ASSETS_DIR = repoPath("assets");

/** What the demo seed stores, until a dev server uploads it. Git ignores `.void`. */
const WRITTEN_DIR = repoPath("apps/graffiti/.void/seed-storage");

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".jpg": "image/jpeg",
  ".json": "application/json",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".webp": "image/webp",
};

// VOID-WORKAROUND(seed-storage): a Node seed cannot write to the dev server's R2. Rows point at a key
// derived from the PDF's contents, and the dev server uploads every object listed below when it starts.
export const seedStorageKey = (base64Pdf: string) =>
  `seed/${createHash("sha256").update(base64Pdf).digest("hex").slice(0, 16)}.pdf`;

type SeedStorageObject = {
  key: string;
  body: Buffer;
  contentType: string;
};

export const listSeedStorageObjects = (): Array<SeedStorageObject> =>
  fs
    .readdirSync(ASSETS_DIR)
    .filter((name) => name.endsWith(".pdf"))
    .map((name) => {
      const body = fs.readFileSync(path.join(ASSETS_DIR, name));

      return {
        key: seedStorageKey(body.toString("base64")),
        body,
        contentType: "application/pdf",
      };
    });

/** Keeps bytes for the dev server to upload, and gives their key. */
export const writeSeedStorageObject = (name: string, body: Uint8Array) => {
  const file = `${createHash("sha256").update(body).digest("hex").slice(0, 16)}${path.extname(name)}`;

  fs.mkdirSync(WRITTEN_DIR, { recursive: true });
  fs.writeFileSync(path.join(WRITTEN_DIR, file), body);

  return `seed/${file}`;
};

export const readSeedStorageObject = (key: string) => {
  const file = path.join(WRITTEN_DIR, path.basename(key));

  return fs.existsSync(file) ? new Uint8Array(fs.readFileSync(file)) : null;
};

/** Forgets what earlier seeds wrote, since the rows that pointed there are gone. */
export const clearSeedStorageObjects = () => {
  fs.rmSync(WRITTEN_DIR, { recursive: true, force: true });
};

const listWrittenObjects = (): Array<SeedStorageObject> =>
  fs.existsSync(WRITTEN_DIR)
    ? fs.readdirSync(WRITTEN_DIR).map((file) => ({
        key: `seed/${file}`,
        body: fs.readFileSync(path.join(WRITTEN_DIR, file)),
        contentType: CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream",
      }))
    : [];

type UploadSeedStorageObjectsOptions = {
  baseUrl: string;
  trustedKey: string;
};

export const uploadSeedStorageObjects = async ({
  baseUrl,
  trustedKey,
}: UploadSeedStorageObjectsOptions) => {
  for (const object of [...listSeedStorageObjects(), ...listWrittenObjects()]) {
    const response = await fetch(
      `${baseUrl}/api/dev/storage?key=${encodeURIComponent(object.key)}`,
      {
        method: "PUT",
        headers: {
          "content-type": object.contentType,
          "x-auth-trusted-key": trustedKey,
        },
        body: new Uint8Array(object.body),
      },
    );

    if (!response.ok) {
      throw new Error(
        `Uploading ${object.key} failed with ${response.status}: ${await response.text()}`,
      );
    }
  }
};
