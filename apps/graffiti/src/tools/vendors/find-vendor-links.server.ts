import { inArray } from "drizzle-orm";
import { unionAll } from "drizzle-orm/pg-core";

import type { Tx } from "../../../db/client";
import {
  equipment,
  estateMemberInvites,
  estateMembers,
  files,
  issueVendors,
  projectVendors,
  tenderInvites,
  vendorComments,
} from "../../../db/schema/index";

/** Which of `ids` anything links to, a file in the trash and a comment too. */
export const findLinkedVendorIds = async (
  reader: Pick<Tx, "select">,
  ids: ReadonlyArray<string>,
) => {
  if (ids.length === 0) {
    return new Set<string>();
  }

  const rows = await unionAll(
    reader
      .select({
        id: files.vendorId,
      })
      .from(files)
      .where(inArray(files.vendorId, [...ids])),
    reader
      .select({
        id: files.brokerId,
      })
      .from(files)
      .where(inArray(files.brokerId, [...ids])),
    reader
      .select({
        id: equipment.vendorId,
      })
      .from(equipment)
      .where(inArray(equipment.vendorId, [...ids])),
    reader
      .select({
        id: tenderInvites.vendorId,
      })
      .from(tenderInvites)
      .where(inArray(tenderInvites.vendorId, [...ids])),
    reader
      .select({
        id: issueVendors.vendorId,
      })
      .from(issueVendors)
      .where(inArray(issueVendors.vendorId, [...ids])),
    reader
      .select({
        id: projectVendors.vendorId,
      })
      .from(projectVendors)
      .where(inArray(projectVendors.vendorId, [...ids])),
    reader
      .select({
        id: files.uploadedByVendorId,
      })
      .from(files)
      .where(inArray(files.uploadedByVendorId, [...ids])),
    reader
      .select({
        id: estateMembers.vendorId,
      })
      .from(estateMembers)
      .where(inArray(estateMembers.vendorId, [...ids])),
    reader
      .select({
        id: estateMemberInvites.vendorId,
      })
      .from(estateMemberInvites)
      .where(inArray(estateMemberInvites.vendorId, [...ids])),
    reader
      .select({
        id: vendorComments.vendorId,
      })
      .from(vendorComments)
      .where(inArray(vendorComments.vendorId, [...ids])),
  );

  return new Set(rows.flatMap(({ id }) => id ?? []));
};
