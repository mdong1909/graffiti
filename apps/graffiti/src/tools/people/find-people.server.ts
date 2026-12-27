import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { db } from "../../../db/client";
import { estateMembers, users } from "../../../db/schema/index";
import { isActiveMember } from "../../server/team/active-member";

// The size of the id's column, past which Postgres refuses the comparison.
const ZPersonIdSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(2_147_483_647));

type FindPeopleOptions = {
  viewerId: number;
  membership: { estateId: number } & MemberAccess;
  /** The accounts' ids. Everyone in the team, when left out. */
  ids?: ReadonlyArray<string>;
};

/** The team's members now, by name. Someone who has left isn't one. */
export const findPeople = async ({ viewerId, membership, ids }: FindPeopleOptions) => {
  const userIds = ids?.flatMap((id) => ZPersonIdSchema.safeParse(id).data ?? []);

  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      avatarImageId: users.avatarImageId,
      whatsappNumber: users.whatsappNumber,
      role: estateMembers.role,
      isAdmin: estateMembers.isAdmin,
      joinedAt: estateMembers.createdAt,
    })
    .from(estateMembers)
    .innerJoin(users, eq(users.id, estateMembers.userId))
    .where(
      and(
        eq(estateMembers.estateId, membership.estateId),
        isActiveMember(estateMembers),
        userIds && inArray(users.id, userIds),
      ),
    )
    .orderBy(asc(users.name), asc(users.id));

  const canReadNumbers = hasPermission(membership, "site.manage");

  return rows.map(({ userId, name, email, whatsappNumber, joinedAt, ...person }) => ({
    ...person,
    id: String(userId),
    name: name || email,
    email,
    /** Null as well for a viewer who may not read it. */
    whatsappNumber: canReadNumbers || userId === viewerId ? whatsappNumber : null,
    /** In ms since the epoch. */
    joinedAt: joinedAt.getTime(),
  }));
};

export type PersonDetails = Awaited<ReturnType<typeof findPeople>>[number];
