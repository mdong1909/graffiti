import { hashString } from "@graffiti/server/crypto/hash-string.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, desc, eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { fileVersions } from "../../../db/schema/index";
import { MAX_SAMPLE_BYTES, ZFileSampleSchema } from "./sample";
import type { FileSample } from "./sample";

const SAMPLE_TYPE = "application/json";

/** Stores the sample of a PDF that came with it, and gives its key. A bad one is left out and never fails the upload. */
export const storeSample = async (part: File | null): Promise<string | null> => {
  if (!part || part.size > MAX_SAMPLE_BYTES) {
    return null;
  }

  const sample = parseSample(await part.text());

  if (!sample) {
    return null;
  }

  try {
    const { key } = await getStorageProvider().uploadFile({
      name: "sample.json",
      type: SAMPLE_TYPE,
      body: new TextEncoder().encode(JSON.stringify(sample)),
    });

    return key;
  } catch (error) {
    logger.warn({ err: error }, "Failed to store a PDF's sample");

    return null;
  }
};

export const readSample = async (key: string): Promise<FileSample | null> => {
  const bytes = await getStorageProvider().getFile(key);

  return bytes && parseSample(new TextDecoder().decode(bytes));
};

const parseSample = (json: string): FileSample | null => {
  try {
    return ZFileSampleSchema.parse(JSON.parse(json));
  } catch {
    return null;
  }
};

export const findNewestUpload = async (tx: Pick<Tx, "select">, fileId: string) => {
  const [upload] = await tx
    .select({
      id: fileVersions.id,
      sampleKey: fileVersions.sampleKey,
    })
    .from(fileVersions)
    .where(and(eq(fileVersions.fileId, fileId), eq(fileVersions.kind, FileVersionKind.UPLOADED)))
    .orderBy(desc(fileVersions.createdAt))
    .limit(1);

  return upload;
};

export const sampleFingerprint = (sample: FileSample) =>
  hashString(JSON.stringify([sample.text, sample.pictures]));
