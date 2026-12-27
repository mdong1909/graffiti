import { createHash, randomUUID } from "node:crypto";

import { hashBytes } from "@graffiti/server/crypto/hash-bytes.ts";
import { openSealedBytes, sealBytes } from "@graffiti/server/crypto/sealed-bytes.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { z } from "zod";

import { BID_PART_BYTES, MAX_BID_BYTES, PDF_MAGIC } from "./bid-limits";

export type BidSource = { bytes: Uint8Array } | { stream: ReadableStream<unknown>; size: number };

// Large files won't fit alongside their encrypted copy in a Worker. Each part is bound
// to one submission and position so it can't be swapped with another revision's bytes.
export const storeBid = async (inviteId: string, source: BidSource) => {
  if ("bytes" in source) {
    const { bytes } = source;
    const key = await storePart(bytes, inviteId);
    return { key, size: bytes.byteLength, sha256: hashBytes(bytes) };
  }
  const { stream, size } = source;
  if (!Number.isSafeInteger(size) || size < PDF_MAGIC.length || size > MAX_BID_BYTES) {
    throw invalidFile();
  }
  const revision = randomUUID();
  const keys: Array<string> = [];
  const hash = createHash("sha256");
  const reader = stream.getReader();
  let total = 0;
  let part = new Uint8Array(Math.min(size, BID_PART_BYTES));
  let offset = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      if (!(value instanceof Uint8Array)) {
        throw invalidFile();
      }
      total += value.byteLength;
      if (total > size) {
        throw invalidFile();
      }
      hash.update(value);
      let start = 0;
      while (start < value.length) {
        const take = Math.min(part.length - offset, value.length - start);
        part.set(value.subarray(start, start + take), offset);
        offset += take;
        start += take;
        if (offset === part.length) {
          if (
            !keys.length &&
            new TextDecoder().decode(part.subarray(0, PDF_MAGIC.length)) !== PDF_MAGIC
          ) {
            throw invalidFile();
          }
          keys.push(await storePart(part, partContext(inviteId, revision, size, keys.length)));
          part = new Uint8Array(
            Math.max(0, Math.min(size - keys.length * BID_PART_BYTES, BID_PART_BYTES)),
          );
          offset = 0;
        }
      }
    }
    if (total !== size) {
      throw invalidFile();
    }
    return {
      key: PREFIX + JSON.stringify({ revision, size, keys }),
      size,
      sha256: hash.digest("hex"),
    };
  } catch (error) {
    await Promise.allSettled(keys.map((key) => getStorageProvider().deleteFile(key)));
    throw error;
  } finally {
    reader.releaseLock();
  }
};

export const readStoredBid = async (key: string, inviteId: string) => {
  const parts = parseParts(key);
  if (!parts) {
    return await readPart(key, inviteId);
  }
  const { revision, keys, size } = parts;
  let index = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const bytes = await readPart(keys[index], partContext(inviteId, revision, size, index));
      controller.enqueue(bytes);
      index++;
      if (index === keys.length) {
        controller.close();
      }
    },
  });
};

export const deleteStoredBid = async (key: string) => {
  const keys = parseParts(key)?.keys ?? [key];
  await Promise.all(keys.map((part) => getStorageProvider().deleteFile(part)));
};

const storePart = async (bytes: Uint8Array, context: string) => {
  const { key } = await getStorageProvider().uploadFile({
    name: "bid",
    type: "application/octet-stream",
    body: await sealBytes(bytes, context),
  });
  return key;
};

const readPart = async (key: string, context: string) => {
  const bytes = await getStorageProvider().getFile(key);
  if (!bytes) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: "Missing bid file." });
  }
  return await openSealedBytes(bytes, context);
};

const partContext = (invite: string, revision: string, size: number, index: number) =>
  `${invite}:${revision}:${size}:${index}`;
const invalidFile = () =>
  new AppError(AppErrorCode.INVALID_BODY, {
    message: "The PDF is incomplete or invalid. Choose it again.",
  });
const PREFIX = "parts-v1:";
const ZParts = z
  .object({
    revision: z.uuid(),
    size: z.int().positive().max(MAX_BID_BYTES),
    keys: z.array(z.string().min(1)).nonempty(),
  })
  .refine(({ size, keys }) => keys.length === Math.ceil(size / BID_PART_BYTES));

const parseParts = (key: string) =>
  key.startsWith(PREFIX) ? ZParts.parse(JSON.parse(key.slice(PREFIX.length))) : null;
