import { and, eq, inArray } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { teamMembers, users } from "../../../db/schema/index";
import { notify } from "../notifications/notify";
import { isActiveMember } from "./active-member";

type Member = {
  teamId: number;
  userId: number;
};

/** Tells the admins that someone took up their invite. */
export const tellOfJoining = async (tx: Tx, { teamId, userId }: Member) => {
  const names = await findNames(tx, [userId]);
  const name = names.get(userId) ?? "";

  await notify(tx, {
    kind: "people.joined",
    teamId,
    userIds: await findAdmins(tx, teamId),
    actor: {
      id: userId,
      name,
    },
    thingId: String(userId),
    data: {
      title: name,
    },
  });
};

/** Tells the admins who stay that someone's membership ended. */
export const tellOfLeaving = async (
  tx: Tx,
  { teamId, userId, endedById }: Member & { endedById: number },
) => {
  const names = await findNames(tx, [userId, endedById]);

  await notify(tx, {
    kind: "people.left",
    teamId,
    userIds: await findAdmins(tx, teamId),
    actor: {
      id: endedById,
      name: names.get(endedById) ?? "",
    },
    thingId: String(userId),
    data: {
      title: names.get(userId) ?? "",
    },
  });
};

const findAdmins = async (tx: Tx, teamId: number) => {
  const admins = await tx
    .select({
      userId: teamMembers.userId,
    })
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.isAdmin, true),
        isActiveMember(teamMembers),
      ),
    );

  return admins.map(({ userId }) => userId);
};

const findNames = async (tx: Tx, userIds: Array<number>) => {
  const found = await tx
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(users)
    .where(inArray(users.id, userIds));

  return new Map(found.map(({ id, name, email }) => [id, name || email]));
};
