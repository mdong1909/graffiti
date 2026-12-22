import { db } from "@graffiti/db/node";
import { envelopeItems } from "@graffiti/db/schema";
import { assertFound } from "@graffiti/db/seed/utils";
import { asc, eq } from "drizzle-orm";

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

/** The current file of an envelope's first item: the signed PDF once the document is sealed. */
export const readFirstEnvelopeItemPdf = async (envelopeId: string) => {
  const item = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, envelopeId),
      orderBy: asc(envelopeItems.order),
      with: {
        documentData: true,
      },
    }),
    "envelope item",
  );

  return await getStoredFile(item.documentData);
};
