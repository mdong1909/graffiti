import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { repoPath } from "./repo-path";

const ASSETS_DIR = repoPath("assets");
const CONTENT_LOGO_PATH = repoPath("packages/assets/content-alignment-logo.png");

export const SEED_LOGO_KEY = "seed/logo.png";

// VOID-WORKAROUND(seed-storage): a Node seed cannot write to the dev server's R2. Rows point at a key
// derived from the PDF's contents, and the dev server uploads every object listed below when it starts.
export const seedStorageKey = (base64Pdf: string) =>
  `seed/${createHash("sha256").update(base64Pdf).digest("hex").slice(0, 16)}.pdf`;

type SeedStorageObject = {
  key: string;
  body: Buffer;
  contentType: string;
};

const listSeedStorageObjects = (): Array<SeedStorageObject> => {
  const pdfs = fs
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

  const contentLogo = fs.readFileSync(CONTENT_LOGO_PATH);

  return [
    ...pdfs,
    {
      key: SEED_LOGO_KEY,
      body: contentLogo,
      contentType: "image/png",
    },
  ];
};

type UploadSeedStorageObjectsOptions = {
  baseUrl: string;
  trustedKey: string;
};

export const uploadSeedStorageObjects = async ({
  baseUrl,
  trustedKey,
}: UploadSeedStorageObjectsOptions) => {
  for (const object of listSeedStorageObjects()) {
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
