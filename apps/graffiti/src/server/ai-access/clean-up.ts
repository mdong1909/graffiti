import { and, eq, isNull, lt, notExists, or } from "drizzle-orm";

import { db } from "../../../db/client";
import {
  aiReads,
  estateMembers,
  oauthClients,
  oauthConsents,
  users,
} from "../../../db/schema/index";
import { isActiveMember } from "../team/active-member";
import { memberHasPermission } from "../team/member-permission";
import { endAiConnection, isConnectionOver, selectConnections } from "./connections";

/** An app has this long to be allowed by someone before its registration goes. Anyone can register one. */
const UNCLAIMED_APP_MS = 24 * 60 * 60 * 1000;

/**
 * Ends the connections past their time, and those of people who can't connect an app any more, so that nothing comes
 * back to life if they join again. Says how many.
 */
export const endLapsedConnections = async (now: Date) => {
  const canStillConnect = db
    .select({
      id: estateMembers.id,
    })
    .from(estateMembers)
    .innerJoin(users, eq(users.id, estateMembers.userId))
    .where(
      and(
        eq(estateMembers.userId, oauthConsents.userId),
        isActiveMember(estateMembers),
        memberHasPermission(estateMembers, "ai.connect"),
        or(isNull(users.banned), eq(users.banned, false)),
      ),
    );

  const lost = await selectConnections(notExists(canStillConnect));
  const over = (await selectConnections(undefined)).filter((each) => isConnectionOver(each, now));
  const ended = new Map([...lost, ...over].map((each) => [each.id, each]));

  for (const { userId, clientId } of ended.values()) {
    await endAiConnection({ userId, clientId });
  }

  return ended.size;
};

/** Deletes the apps that registered themselves and that nobody allowed, or used in the last 90 days. */
export const deleteUnclaimedApps = async (now: Date) => {
  const deleted = await db
    .delete(oauthClients)
    .where(
      and(
        lt(oauthClients.createdAt, new Date(now.getTime() - UNCLAIMED_APP_MS)),
        notExists(
          db
            .select({
              id: oauthConsents.id,
            })
            .from(oauthConsents)
            .where(eq(oauthConsents.clientId, oauthClients.clientId)),
        ),
        notExists(
          db
            .select({
              id: aiReads.id,
            })
            .from(aiReads)
            .where(eq(aiReads.clientId, oauthClients.clientId)),
        ),
      ),
    )
    .returning({
      id: oauthClients.id,
    });

  return deleted.length;
};
