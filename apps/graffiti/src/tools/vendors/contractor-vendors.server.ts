import { and, asc, eq, exists, or } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { estateMemberInvites, estateMembers, vendors } from "../../../db/schema/index";
import { isActiveMember } from "../../server/team/active-member";
import { isPendingInvite } from "../../server/team/pending-invite";

/** The estate's vendors whose people have access, or are invited to it: the ones there is a point in sharing with. */
export const findContractorVendors = async (tx: Pick<Tx, "select">, estateId: number) =>
  await tx
    .select({
      id: vendors.id,
      name: vendors.name,
    })
    .from(vendors)
    .where(
      and(
        eq(vendors.estateId, estateId),
        or(
          exists(
            tx
              .select({
                id: estateMembers.id,
              })
              .from(estateMembers)
              .where(and(eq(estateMembers.vendorId, vendors.id), isActiveMember(estateMembers))),
          ),
          exists(
            tx
              .select({
                id: estateMemberInvites.id,
              })
              .from(estateMemberInvites)
              .where(and(eq(estateMemberInvites.vendorId, vendors.id), isPendingInvite())),
          ),
        ),
      ),
    )
    .orderBy(asc(vendors.name));

/** Whether anyone who works for the vendor has access, or is invited to it. */
export const hasContractors = async (
  tx: Pick<Tx, "select">,
  { estateId, vendorId }: { estateId: number; vendorId: string },
) => (await findContractorVendors(tx, estateId)).some(({ id }) => id === vendorId);
