import { FiledValueSetBy } from "@graffiti/shared/records/enums.ts";
import { normalizeUen } from "@graffiti/shared/vendors/uen.ts";
import { toPlainName } from "@graffiti/shared/vendors/vendor.ts";
import { eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { files } from "../../../db/schema/index";
import { findOrCreateExtractedVendor } from "../vendors/find-or-create-vendor.server";
import type { Evidence } from "./filing-evidence.server";

type CurrentFile = Pick<
  typeof files.$inferSelect,
  "id" | "estateId" | "vendorId" | "vendorSetBy" | "brokerId" | "brokerSetBy"
>;

/** Called under the estate vendor lock, before releasing the current file lock. */
export const filePolicy = async (
  tx: Tx,
  file: CurrentFile,
  evidence: Evidence,
  scores: Map<string, number>,
) => {
  const notes: Array<string> = [];
  const { issuer, broker, starts, ends, premium } = evidence;
  if (
    !issuer ||
    (scores.get("issuer") ?? 0) < 0.9 ||
    (broker &&
      (toPlainName(issuer.name) === toPlainName(broker.name) ||
        (broker.uen && issuer.uen && normalizeUen(issuer.uen) === normalizeUen(broker.uen))))
  ) {
    return "Check the insurance parties. The issuer is unclear.";
  }
  if (starts && ends && starts <= ends) {
    notes.push("Cover from " + starts + " to " + ends);
  }
  if (premium) {
    notes.push("Premium " + premium);
  }
  let insurerId = file.vendorId;
  if (!file.vendorId && file.vendorSetBy !== FiledValueSetBy.PERSON) {
    const id = await findOrCreateExtractedVendor(tx, file.estateId, issuer);
    if (id && id !== file.brokerId) {
      await tx
        .update(files)
        .set({
          vendorId: id,
          vendorSetBy: FiledValueSetBy.AI,
        })
        .where(eq(files.id, file.id));
      insurerId = id;
      notes.push("Linked the issuing insurer");
    } else {
      notes.push("Review insurer " + issuer.name);
    }
  }
  if (broker && !file.brokerId && file.brokerSetBy !== FiledValueSetBy.PERSON) {
    const id =
      (scores.get("broker") ?? 0) >= 0.9
        ? await findOrCreateExtractedVendor(tx, file.estateId, broker)
        : null;
    if (id && id !== insurerId) {
      await tx
        .update(files)
        .set({
          brokerId: id,
          brokerSetBy: FiledValueSetBy.AI,
        })
        .where(eq(files.id, file.id));
      notes.push("Linked the broker");
    } else {
      notes.push("Review broker " + broker.name);
    }
  }
  return notes.join(" · ");
};
