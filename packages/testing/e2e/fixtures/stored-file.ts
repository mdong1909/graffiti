import { db } from "@db/client";
import { envelopeItems } from "@db/schema/index";
import { assertFound } from "@db/seed/utils";
import { eq } from "drizzle-orm";

import { E2E_BASE_URL } from "./dev-server";

/**
 * Reads a stored file through the dev server, because a spec runs in Node and cannot read local R2.
 * `data` is the storage key a `DocumentData` row holds.
 */
export const getStoredFile = async ({ data }: { data: string }) => {
  const trustedKey = process.env.AUTH_TRUSTED_KEY;

  if (!trustedKey) {
    throw new Error("AUTH_TRUSTED_KEY must be set in apps/graffiti/.env to read stored files.");
  }

  const response = await fetch(`${E2E_BASE_URL}/api/dev/storage?key=${encodeURIComponent(data)}`, {
    headers: {
      "x-auth-trusted-key": trustedKey,
    },
  });

  if (!response.ok) {
    throw new Error(`Reading ${data} failed with ${response.status}`);
  }

  return new Uint8Array(await response.arrayBuffer());
};

/** The current file of an envelope's PDF: the signed PDF once the document is sealed. */
export const readEnvelopePdf = async (envelopeId: string) => {
  const item = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, envelopeId),
      with: {
        documentData: true,
      },
    }),
    "envelope item",
  );

  return await getStoredFile(item.documentData);
};
