import { FiledValueSetBy, SuggestionStatus } from "@graffiti/shared/records/enums.ts";
import { isUen, normalizeUen } from "@graffiti/shared/vendors/uen.ts";
import { toPlainName } from "@graffiti/shared/vendors/vendor.ts";
import { and, eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { files, vendors, vendorAliases } from "../../../db/schema/index";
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
    const id = await resolveParty(tx, file.estateId, issuer);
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
      (scores.get("broker") ?? 0) >= 0.9 ? await resolveParty(tx, file.estateId, broker) : null;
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

const resolveParty = async (tx: Tx, estateId: number, party: NonNullable<Evidence["issuer"]>) => {
  const name = party.name.trim();
  const uen = party.uen ? normalizeUen(party.uen) : null;
  const plain = toPlainName(name);
  if (!plain || (uen && !isUen(uen))) {
    return null;
  }
  const directory = await tx
    .select({
      id: vendors.id,
      name: vendors.name,
      alias: vendorAliases.name,
      uen: vendors.uen,
      archived: vendors.archivedAt,
    })
    .from(vendors)
    .leftJoin(
      vendorAliases,
      and(eq(vendorAliases.vendorId, vendors.id), eq(vendorAliases.estateId, estateId)),
    )
    .where(eq(vendors.estateId, estateId));
  const matches = directory.filter(
    (row) =>
      (uen && row.uen === uen) ||
      [row.name, row.alias].some((value) => value && toPlainName(value) === plain),
  );
  if (matches.length) {
    const [first] = matches;
    if (
      first.archived ||
      matches.some((row) => row.id !== first.id) ||
      (uen && first.uen && first.uen !== uen)
    ) {
      return null;
    }
    const exact = matches.some((row) =>
      [row.name, row.alias].some((value) => value?.toLowerCase() === name.toLowerCase()),
    );
    return exact || (uen && first.uen === uen) ? first.id : null;
  }
  if (!uen && !/\b(?:limited|ltd|llp|inc)\.?$/i.test(name)) {
    return null;
  }
  const [added] = await tx
    .insert(vendors)
    .values({
      name,
      uen,
      estateId,
      status: SuggestionStatus.APPROVED,
    })
    .onConflictDoNothing()
    .returning({
      id: vendors.id,
    });
  return added?.id ?? null;
};
