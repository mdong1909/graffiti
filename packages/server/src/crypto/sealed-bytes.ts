import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";
import { requireConfig } from "@graffiti/shared/utils/config.ts";

const IV_BYTES = 12;

/**
 * Encrypts a file for storage, so reading the bucket is not enough to open it. `context` names what it belongs to:
 * the same one is needed to open it, so one record's file can't be passed off as another's.
 *
 * WebCrypto rather than `symmetricEncrypt`, which works on strings and is slow in JavaScript for a whole PDF.
 */
export const sealBytes = async (bytes: Uint8Array, context: string) => {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const encrypted = await crypto.subtle.encrypt(
    getAlgorithm(iv, context),
    await getKey(),
    toArrayBufferBytes(bytes),
  );

  const sealed = new Uint8Array(IV_BYTES + encrypted.byteLength);

  sealed.set(iv);
  sealed.set(new Uint8Array(encrypted), IV_BYTES);

  return sealed;
};

/** Opens what `sealBytes` made. Throws when the bytes were changed or belong to another `context`. */
export const openSealedBytes = async (sealed: Uint8Array, context: string) => {
  const bytes = toArrayBufferBytes(sealed);

  return new Uint8Array(
    await crypto.subtle.decrypt(
      getAlgorithm(bytes.subarray(0, IV_BYTES), context),
      await getKey(),
      bytes.subarray(IV_BYTES),
    ),
  );
};

const getAlgorithm = (iv: Uint8Array<ArrayBuffer>, context: string) => ({
  name: "AES-GCM",
  iv,
  additionalData: new TextEncoder().encode(context),
});

const getKey = async () => {
  const secret = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(requireConfig("ENCRYPTION_KEY")),
    "HKDF",
    false,
    ["deriveKey"],
  );

  return await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(),
      info: new TextEncoder().encode("graffiti sealed file"),
    },
    secret,
    {
      name: "AES-GCM",
      length: 256,
    },
    false,
    ["encrypt", "decrypt"],
  );
};
