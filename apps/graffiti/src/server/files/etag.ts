import { sha256 } from "@graffiti/server/crypto/symmetric.ts";

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

export const getEtag = (value: string) => toHex(sha256(value));
