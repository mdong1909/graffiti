import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";

import type { Tx } from "../../../../db/client";
import { addSignedVersion } from "../../files/add-file.server";

type SealedFile = {
  fileId: string;
  storageKey: string;
  /** Without the certificate and history that sealing adds. */
  contentPageCount: number;
};

/** Gives the file of a completed envelope its sealed PDF. Part of the transaction that completes it. */
export const addSignedFile = async (
  tx: Tx,
  {
    recipients,
    sealedFile,
    signedAt,
  }: {
    recipients: ReadonlyArray<Pick<Recipient, "name" | "role" | "userId">>;
    sealedFile: SealedFile;
    signedAt: Date;
  },
) => {
  await addSignedVersion(tx, {
    ...sealedFile,
    signedAt,
    vendorName: getVendorName(recipients),
  });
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
