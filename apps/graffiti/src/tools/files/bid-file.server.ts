import { PDF_TYPE } from "@graffiti/shared/files/file-types.ts";
import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { files, fileVersions } from "../../../db/schema/index";
import { findOrCreateVendor } from "../vendors/find-or-create-vendor.server";

type Bid = {
  id: string;
  /** The encrypted object. */
  storageKey: string;
  vendorName: string;
  /** Null for an invite sent before invites had one. */
  vendorId: string | null;
  tender: {
    estateId: number;
    createdById: number;
    title: string;
    closesAt: Date;
  };
};

/**
 * Puts a vendor's bid in the estate's files, or its new object in place of the last one. The estate sees the file before
 * the tender closes, so it says only what Tenders does by then: that this vendor has bid, not when, and not the name of
 * what they sent.
 */
export const putBidInFiles = async (
  tx: Tx,
  { id, storageKey, vendorName, vendorId, tender }: Bid,
) => {
  const { estateId, createdById, title, closesAt } = tender;

  const [added] = await tx
    .insert(files)
    .values({
      estateId,
      // A vendor has no account. What shows a file says it's from them.
      uploadedById: createdById,
      bidId: id,
      contentType: PDF_TYPE,
      name: `${vendorName} - ${title}`.slice(0, 255),
      vendorId: vendorId ?? (await findOrCreateVendor(tx, estateId, vendorName)),
      // When the estate gets to open it.
      createdAt: closesAt,
    })
    .onConflictDoNothing({
      target: files.bidId,
    })
    .returning({
      id: files.id,
    });

  if (added) {
    await tx.insert(fileVersions).values({
      fileId: added.id,
      kind: FileVersionKind.UPLOADED,
      storageKey,
      createdAt: closesAt,
    });

    return;
  }

  const [file] = await tx
    .select({
      id: files.id,
    })
    .from(files)
    .where(eq(files.bidId, id));

  // The same version, because a new one would tell the estate that the bid was replaced.
  await tx
    .update(fileVersions)
    .set({
      storageKey,
    })
    .where(eq(fileVersions.fileId, file.id));
};
