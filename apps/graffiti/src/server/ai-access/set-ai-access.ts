import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq, exists, inArray, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import {
  estateGlobalSettings,
  estateMembers,
  estates,
  oauthConsents,
  oauthRefreshTokens,
} from "../../../db/schema/index";
import { getActiveMembership } from "../team/get-active-team";
import { endAiConnection } from "./connections";

/** Lets the estate's people connect AI apps, or stops it, which disconnects every app of everyone at once. */
export const setAiAccess = async (userId: number, isOn: boolean) => {
  const { estateId } = await requireEstateManager(userId);

  await db.transaction(async (tx) => {
    const ownSettings = exists(
      tx
        .select({
          id: estates.id,
        })
        .from(estates)
        .where(
          and(
            eq(estates.id, estateId),
            eq(estates.estateGlobalSettingsId, estateGlobalSettings.id),
          ),
        ),
    );

    if (isOn) {
      await tx
        .update(estateGlobalSettings)
        .set({
          aiAccessSince: new Date(),
          aiAccessById: userId,
        })
        // Turning on what is on already keeps who did it first.
        .where(and(ownSettings, isNull(estateGlobalSettings.aiAccessSince)));

      return;
    }

    await tx
      .update(estateGlobalSettings)
      .set({
        aiAccessSince: null,
        aiAccessById: null,
      })
      .where(ownSettings);

    const people = tx
      .select({
        userId: estateMembers.userId,
      })
      .from(estateMembers)
      .where(eq(estateMembers.estateId, estateId));

    await tx.delete(oauthRefreshTokens).where(inArray(oauthRefreshTokens.userId, people));
    await tx.delete(oauthConsents).where(inArray(oauthConsents.userId, people));
  });

  return estateId;
};

/** Disconnects an app: one's own, or anyone's in the estate for an admin. */
export const disconnectAiApp = async (viewerId: number, connectionId: number) => {
  const [connection] = await db
    .select({
      userId: oauthConsents.userId,
      clientId: oauthConsents.clientId,
    })
    .from(oauthConsents)
    .where(eq(oauthConsents.id, connectionId));

  const isAllowed =
    connection?.userId === viewerId ||
    (connection?.userId && (await managesPerson(viewerId, connection.userId)));

  if (!connection?.userId || !isAllowed) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Connection not found",
    });
  }

  await endAiConnection({ userId: connection.userId, clientId: connection.clientId });
};

const requireEstateManager = async (userId: number) => {
  const membership = await getActiveMembership(userId);

  if (!membership || !hasPermission(membership, "estate.manage")) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Only an admin can do this",
    });
  }

  return membership;
};

const managesPerson = async (viewerId: number, userId: number) => {
  const membership = await getActiveMembership(viewerId);

  if (!membership || !hasPermission(membership, "estate.manage")) {
    return false;
  }

  // Someone who has left is still the estate's: an app of theirs can be disconnected too.
  const person = await db.query.estateMembers.findFirst({
    where: and(eq(estateMembers.userId, userId), eq(estateMembers.estateId, membership.estateId)),
    columns: {
      id: true,
    },
  });

  return person !== undefined;
};
