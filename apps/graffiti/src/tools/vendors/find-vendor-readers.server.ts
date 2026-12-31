import { and, asc, eq, isNull } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { estateMembers, users } from "../../../db/schema/index";
import { isActiveMember } from "../../server/team/active-member";

/** Everyone who reads what is said about a vendor, by name: the estate's own people, never a contractor. */
export const findVendorReaders = async (reader: Pick<Tx, "select">, estateId: number) => {
  const rows = await reader
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      avatarImageId: users.avatarImageId,
    })
    .from(estateMembers)
    .innerJoin(users, eq(users.id, estateMembers.userId))
    .where(
      and(
        eq(estateMembers.estateId, estateId),
        isActiveMember(estateMembers),
        isNull(estateMembers.vendorId),
      ),
    )
    .orderBy(asc(users.name), asc(users.id));

  return rows.map(({ userId, name, email, avatarImageId }) => ({
    userId,
    name: name || email,
    avatarImageId,
  }));
};

export type VendorReader = Awaited<ReturnType<typeof findVendorReaders>>[number];
