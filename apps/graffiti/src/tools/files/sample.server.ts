import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";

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
