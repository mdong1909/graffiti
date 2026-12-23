import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { sortBy } from "remeda";

import type { Tx } from "../../../../db/client";
import { addSignedVersion } from "../../files/add-file.server";

export type SealedFile = {
  fileId: string;
  storageKey: string;
  /** Without the certificate and history that sealing adds. */
  contentPageCount: number;
};

/** Gives each file of a completed envelope its sealed PDF. Part of the transaction that completes it. */
export const addSignedFiles = async (
  tx: Tx,
  {
    recipients,
    sealedFiles,
    signedAt,
  }: {
    recipients: ReadonlyArray<Pick<Recipient, "name" | "role" | "userId">>;
    sealedFiles: ReadonlyArray<SealedFile>;
    signedAt: Date;
  },
) => {
  const vendorName = getVendorName(recipients);

  // Always in this order, which `lockFiles` takes them in too, so two transactions can't each wait for the other.
  for (const sealed of sortBy(sealedFiles, ({ fileId }) => fileId)) {
    await addSignedVersion(tx, {
      ...sealed,
      signedAt,
      vendorName,
    });
  }
};

/**
 * The one signer from outside the estate. With none or several it isn't clear who the vendor is, so a person says.
 */
const getVendorName = (recipients: ReadonlyArray<Pick<Recipient, "name" | "role" | "userId">>) => {
  const outsiders = recipients.filter(
    ({ role, userId }) => role === RecipientRole.SIGNER && userId === null,
  );

  return outsiders.length === 1 ? outsiders[0].name.trim() || null : null;
};
