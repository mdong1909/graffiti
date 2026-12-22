import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../../db/client";
import type { Db, Tx } from "../../../../../db/client";
import { cscCredentials } from "../../../../../db/schema/index";

/**
 * DB helpers for `CscCredential` — the per-recipient row that holds the
 * TSP-validated certificate chain, the resolved algorithm policy, and the
 * encrypted service-scope access token.
 *
 * Lifecycle mirrors {@link sign-session.ts} but with a longer-lived row:
 *
 * - {@link upsertCscCredential} — service-scope OAuth callback writes the
 *   full credential after `credentials/info` + algorithm validation succeed.
 *   Re-runs replace prior bytes (cert / token rotates as the TSP refreshes).
 * - {@link loadCscCredential} — sign-time fetches by `recipientId` to recover
 *   the persisted algorithm + encrypted service token; returns `null` when
 *   the recipient never completed service-scope OAuth.
 *
 * Encryption is the caller's job — both byte columns hold raw ciphertext
 * produced by {@link encryptCscToken} so the helpers stay cipher-agnostic.
 * Cascade cleanup on `Recipient` delete removes the row transitively.
 */

export type CscCredentialRow = {
  id: string;
  recipientId: number;
  providerId: string;
  credentialId: string;
  certCache: Uint8Array | null;
  signatureAlgorithm: string;
  keyType: string;
  digestAlgorithm: string;
  keyLenBits: number | null;
  signAlgoParams: string | null;
  serviceTokenCiphertext: Uint8Array | null;
  serviceTokenExpiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type UpsertCscCredentialInput = {
  recipientId: number;
  providerId: string;
  credentialId: string;
  /** Length-prefixed X.509 chain — produced from `cscCredentialsInfo.cert.certificates`. */
  certCache: Uint8Array;
  /** OID persisted from {@link CscAlgorithmPolicy.signAlgoOid}. */
  signatureAlgorithm: string;
  /** `'RSA'` or `'ECDSA'` from the resolved policy. */
  keyType: string;
  /** `'SHA-256'` / `'SHA-384'` / `'SHA-512'` from the resolved policy. */
  digestAlgorithm: string;
  keyLenBits: number;
  /** RSASSA-PSS only; omit otherwise. */
  signAlgoParams?: string;
  /** Output of {@link encryptCscToken}. */
  serviceTokenCiphertext: Uint8Array;
  /** Mirrors the TSP's `expires_in` projected onto wall-clock. */
  serviceTokenExpiresAt: Date;
};

/**
 * Create or refresh the per-recipient credential row at service-scope OAuth
 * callback success. Replaces every prior byte payload — a re-auth always
 * supersedes the prior cert + token (TSPs may have rotated either).
 */
export const upsertCscCredential = async (
  client: Db | Tx,
  input: UpsertCscCredentialInput,
): Promise<CscCredentialRow> => {
  const {
    recipientId,
    providerId,
    credentialId,
    certCache,
    signatureAlgorithm,
    keyType,
    digestAlgorithm,
    keyLenBits,
    signAlgoParams,
    serviceTokenCiphertext,
    serviceTokenExpiresAt,
  } = input;

  const values = {
    providerId,
    credentialId,
    certCache: toArrayBufferBytes(certCache),
    signatureAlgorithm,
    keyType,
    digestAlgorithm,
    keyLenBits,
    signAlgoParams: signAlgoParams ?? null,
    serviceTokenCiphertext: toArrayBufferBytes(serviceTokenCiphertext),
    serviceTokenExpiresAt,
  };

  const [row] = await client
    .insert(cscCredentials)
    .values({
      recipientId,
      ...values,
    })
    .onConflictDoUpdate({
      target: cscCredentials.recipientId,
      set: values,
    })
    .returning();

  return toCscCredentialRow(row);
};

/**
 * Fetch the credential row for a recipient. Returns `null` when absent — the
 * recipient hasn't completed service-scope OAuth yet (loader path) or the
 * recipient cascade fired (cleanup path). Both are normal terminal outcomes.
 */
export const loadCscCredential = async (recipientId: number): Promise<CscCredentialRow | null> => {
  const row = await db.query.cscCredentials.findFirst({
    where: eq(cscCredentials.recipientId, recipientId),
  });

  return row ? toCscCredentialRow(row) : null;
};

const toCscCredentialRow = (row: {
  id: string;
  recipientId: number;
  providerId: string;
  credentialId: string;
  certCache: Uint8Array | null;
  signatureAlgorithm: string;
  keyType: string;
  digestAlgorithm: string;
  keyLenBits: number | null;
  signAlgoParams: string | null;
  serviceTokenCiphertext: Uint8Array | null;
  serviceTokenExpiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): CscCredentialRow => ({
  id: row.id,
  recipientId: row.recipientId,
  providerId: row.providerId,
  credentialId: row.credentialId,
  certCache: row.certCache,
  signatureAlgorithm: row.signatureAlgorithm,
  keyType: row.keyType,
  digestAlgorithm: row.digestAlgorithm,
  keyLenBits: row.keyLenBits,
  signAlgoParams: row.signAlgoParams,
  serviceTokenCiphertext: row.serviceTokenCiphertext,
  serviceTokenExpiresAt: row.serviceTokenExpiresAt,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});
