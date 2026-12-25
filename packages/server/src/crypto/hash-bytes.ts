import crypto from "node:crypto";

/** The SHA-256 of a file, as `shasum -a 256` prints it. */
export const hashBytes = (bytes: Uint8Array) =>
  crypto.createHash("sha256").update(bytes).digest("hex");
