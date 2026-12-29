import { asc, and, eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { estateMemberInvites, estates } from "../../../db/schema/index";
import { isPendingInvite } from "../../server/team/pending-invite";
import { lockVendor } from "./change-vendor.server";

/**
 * Locks who has access through a vendor, for changing it. Accepting an invite locks the invite, and then the estate and
 * the vendor by joining them. In another order here, ending access could fail because someone joined just then.
 */
export const lockVendorAccess = async (tx: Tx, estateId: number, vendorId: string) => {
  await tx
    .select({
      id: estateMemberInvites.id,
    })
    .from(estateMemberInvites)
    .where(and(eq(estateMemberInvites.vendorId, vendorId), isPendingInvite()))
    .orderBy(asc(estateMemberInvites.id))
    .for("update");
  // Not "update", which would wait for everyone who is adding something to the estate.
  await tx
    .select({
      id: estates.id,
    })
    .from(estates)
    .where(eq(estates.id, estateId))
    .for("no key update");

  return await lockVendor(tx, estateId, vendorId);
};
