import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { and, desc, eq, inArray, max } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import { db } from "../../../db/client";
import {
  aiReads,
  estateGlobalSettings,
  estateMembers,
  estates,
  oauthClients,
  oauthConsents,
  oauthRefreshTokens,
  users,
} from "../../../db/schema/index";
import { getActiveMembership } from "../team/get-active-team";
import type { ActiveMembership } from "../team/get-active-team";

const DAY_MS = 24 * 60 * 60 * 1000;

/** A connection nobody used for this long ends. */
const UNUSED_LIMIT_MS = 30 * DAY_MS;

/** However much it is used, the person approves it again after this long. */
const APPROVAL_LIMIT_MS = 90 * DAY_MS;

export type AiConnection = {
  id: number;
  userId: number;
  userName: string | null;
  clientId: string;
  appName: string;
  approvedAt: Date;
  lastUsedAt: Date | null;
};

export const isConnectionOver = (
  { approvedAt, lastUsedAt }: Pick<AiConnection, "approvedAt" | "lastUsedAt">,
  now: Date,
) => {
  // An approval counts as use, or an app approved again after a pause would end at once.
  const lastActive = Math.max(approvedAt.getTime(), lastUsedAt?.getTime() ?? 0);

  return (
    now.getTime() - approvedAt.getTime() >= APPROVAL_LIMIT_MS ||
    now.getTime() - lastActive >= UNUSED_LIMIT_MS
  );
};

/** Whether the estate's admins let its people connect AI apps. */
export const isAiAccessOn = async (estateId: number) => {
  const [settings] = await db
    .select({
      aiAccessSince: estateGlobalSettings.aiAccessSince,
    })
    .from(estates)
    .innerJoin(estateGlobalSettings, eq(estateGlobalSettings.id, estates.estateGlobalSettingsId))
    .where(eq(estates.id, estateId));

  return settings !== undefined && settings.aiAccessSince !== null;
};

/** The membership an AI app would read as, or null when this person can't connect one now. */
export const getAiMembership = async (userId: number): Promise<ActiveMembership | null> => {
  const [membership, user] = await Promise.all([
    getActiveMembership(userId),
    db.query.users.findFirst({
      where: eq(users.id, userId),
      columns: {
        banned: true,
      },
    }),
  ]);

  if (!membership || !user || user.banned || !hasPermission(membership, "ai.connect")) {
    return null;
  }

  return (await isAiAccessOn(membership.estateId)) ? membership : null;
};

/** The apps connected now, newest first: one person's, or everyone's in an estate. */
export const findAiConnections = async (
  of: { userId: number } | { estateId: number },
  now: Date,
): Promise<Array<AiConnection>> => {
  const ofWhom =
    "userId" in of
      ? eq(oauthConsents.userId, of.userId)
      : inArray(
          oauthConsents.userId,
          db
            .select({
              userId: estateMembers.userId,
            })
            .from(estateMembers)
            .where(eq(estateMembers.estateId, of.estateId)),
        );

  const connections = await selectConnections(ofWhom);

  return connections.filter((connection) => !isConnectionOver(connection, now));
};

/** The connection `userId` has with an app, or null. One past its time is ended here. */
export const findLiveConnection = async (
  { userId, clientId }: { userId: number; clientId: string },
  now: Date,
): Promise<AiConnection | null> => {
  const [connection] = await selectConnections(
    and(eq(oauthConsents.userId, userId), eq(oauthConsents.clientId, clientId)),
  );

  if (!connection) {
    return null;
  }

  if (isConnectionOver(connection, now)) {
    await endAiConnection({ userId, clientId });

    return null;
  }

  return connection;
};

/**
 * Disconnects one app of one person. An access token lasts up to an hour more, but every request looks for the
 * connection first, so it opens nothing from now on.
 */
export const endAiConnection = async ({
  userId,
  clientId,
}: {
  userId: number;
  clientId: string;
}) => {
  await db.transaction(async (tx) => {
    await tx
      .delete(oauthRefreshTokens)
      .where(and(eq(oauthRefreshTokens.userId, userId), eq(oauthRefreshTokens.clientId, clientId)));
    await tx
      .delete(oauthConsents)
      .where(and(eq(oauthConsents.userId, userId), eq(oauthConsents.clientId, clientId)));
  });
};

/** Connections as they are stored, the ones past their time included. */
export const selectConnections = async (where: SQL | undefined): Promise<Array<AiConnection>> => {
  const lastReads = db
    .select({
      userId: aiReads.userId,
      clientId: aiReads.clientId,
      lastUsedAt: max(aiReads.createdAt).as("lastUsedAt"),
    })
    .from(aiReads)
    .groupBy(aiReads.userId, aiReads.clientId)
    .as("lastReads");

  const rows = await db
    .select({
      id: oauthConsents.id,
      userId: users.id,
      userName: users.name,
      clientId: oauthConsents.clientId,
      appName: oauthClients.name,
      // Approving again changes only this.
      approvedAt: oauthConsents.updatedAt,
      lastUsedAt: lastReads.lastUsedAt,
    })
    .from(oauthConsents)
    .innerJoin(users, eq(users.id, oauthConsents.userId))
    .innerJoin(oauthClients, eq(oauthClients.clientId, oauthConsents.clientId))
    .leftJoin(
      lastReads,
      and(
        eq(lastReads.userId, oauthConsents.userId),
        eq(lastReads.clientId, oauthConsents.clientId),
      ),
    )
    .where(where)
    .orderBy(desc(oauthConsents.updatedAt), desc(oauthConsents.id));

  return rows.map((row) => ({
    ...row,
    appName: getAppName(row.appName),
  }));
};

/** The name an app gave itself, which nobody checked. */
export const getAppName = (name: string | null) => name?.trim().slice(0, 80) || "Unnamed app";
