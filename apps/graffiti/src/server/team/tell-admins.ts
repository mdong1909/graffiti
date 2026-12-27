import { and, eq, inArray } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { estateMembers, users } from "../../../db/schema/index";
import { notify } from "../notifications/notify";
import { isActiveMember } from "./active-member";

type Member = {
  estateId: number;
  userId: number;
};

/** Tells the admins that someone took up their invite. */
export const tellOfJoining = async (tx: Tx, { estateId, userId }: Member) => {
  const names = await findNames(tx, [userId]);
  const name = names.get(userId) ?? "";

  await notify(tx, {
    kind: "people.joined",
    estateId,
    userIds: await findAdmins(tx, estateId),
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
  { estateId, userId, endedById }: Member & { endedById: number },
) => {
  const names = await findNames(tx, [userId, endedById]);

  await notify(tx, {
    kind: "people.left",
    estateId,
    userIds: await findAdmins(tx, estateId),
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

const findAdmins = async (tx: Tx, estateId: number) => {
  const admins = await tx
    .select({
      userId: estateMembers.userId,
    })
    .from(estateMembers)
    .where(
      and(
        eq(estateMembers.estateId, estateId),
        eq(estateMembers.isAdmin, true),
        isActiveMember(estateMembers),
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
