import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import {
  estateMembers,
  issueFollowers,
  issues,
  issueVendors,
  vendors,
} from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { leaveProjects } from "./change-project.server";

type StopSharingWithVendorOptions = {
  estateId: number;
  vendorId: string;
  /** Who ended the vendor's access. */
  userId: number;
};

/**
 * Stops sharing every issue with a vendor nobody works for here any more, the ones they opened too, and takes it off
 * every project. Whoever is hired
 * later sees one only once it is shared again, because it may have been written on since.
 */
export const stopSharingWithVendor = async (
  tx: Tx,
  { estateId, vendorId, userId }: StopSharingWithVendorOptions,
) => {
  await leaveProjects(tx, { estateId, vendorId });

  const stopped = await tx
    .update(issueVendors)
    .set({
      unsharedAt: new Date(),
    })
    .where(
      and(
        eq(issueVendors.vendorId, vendorId),
        isNotNull(issueVendors.sharedAt),
        isNull(issueVendors.unsharedAt),
      ),
    )
    .returning({
      issueId: issueVendors.issueId,
    });

  if (stopped.length === 0) {
    return;
  }

  const issueIds = stopped.map(({ issueId }) => issueId);

  await tx.delete(issueFollowers).where(
    and(
      inArray(issueFollowers.issueId, issueIds),
      inArray(
        issueFollowers.userId,
        tx
          .select({
            userId: estateMembers.userId,
          })
          .from(estateMembers)
          .where(and(eq(estateMembers.vendorId, vendorId), eq(estateMembers.estateId, estateId))),
      ),
    ),
  );

  const [vendor] = await tx
    .select({
      name: vendors.name,
    })
    .from(vendors)
    .where(eq(vendors.id, vendorId));
  const titles = await tx
    .select({
      id: issues.id,
      title: issues.title,
    })
    .from(issues)
    .where(inArray(issues.id, issueIds));

  for (const { id, title } of titles) {
    await recordEvent(tx, {
      kind: "issues.unshared",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title,
        vendor: vendor.name,
        vendorId,
      },
    });
  }
};
