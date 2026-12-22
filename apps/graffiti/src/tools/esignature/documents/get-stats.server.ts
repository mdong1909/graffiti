import { STATS_COUNT_CAP } from "@graffiti/shared/constants/document.ts";
import { TEAM_DOCUMENT_VISIBILITY_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
  SigningStatus,
  TeamMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import type { SQL } from "drizzle-orm";
import { and, count, eq, gte, ilike, inArray, isNull, ne, or } from "drizzle-orm";
import { DateTime } from "luxon";

import { db } from "../../../../db/client";
import { envelopes, recipients, users } from "../../../../db/schema/index";
import { getTeamById } from "../../../server/team/get-team";
import type { PeriodSelectorValue } from "./find-documents.server";
import { hasExpiredRecipient, recipientExists, senderEmailIs } from "./query-helpers.server";

export type GetStatsInput = {
  userId: number;
  teamId: number;
  period?: PeriodSelectorValue;
  search?: string;
  folderId?: string;
  /**
   * Ignore `folderId` and return envelopes from every folder, including the root.
   * The app has no folder navigation, so its documents list must not hide foldered envelopes.
   */
  includeAllFolders?: boolean;
  senderIds?: Array<number>;
};

/**
 * Builds a capped count from a condition: wraps it as
 * `SELECT COUNT(*) FROM (SELECT id FROM ... LIMIT cap+1) sub`
 * and clamps the result to STATS_COUNT_CAP.
 */
const cappedCount = async (condition: SQL | undefined): Promise<number> => {
  const [result] = await db.select({ total: count() }).from(
    db
      .select({ id: envelopes.id })
      .from(envelopes)
      .where(condition)
      .limit(STATS_COUNT_CAP + 1)
      .as("capped"),
  );

  return Math.min(Number(result?.total ?? 0), STATS_COUNT_CAP);
};

export const getStats = async ({
  userId,
  teamId,
  period,
  search = "",
  folderId,
  includeAllFolders = false,
  senderIds,
}: GetStatsInput) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { id: true, email: true },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
    });
  }

  const team = await getTeamById({ userId, teamId });

  const teamEmail = team.teamEmail?.email ?? null;
  const currentTeamRole = team.currentTeamRole ?? TeamMemberRole.MEMBER;
  const allowedVisibilities = TEAM_DOCUMENT_VISIBILITY_MAP[currentTeamRole];

  const searchQuery = search.trim();
  const hasSearch = searchQuery.length > 0;
  const searchPattern = `%${searchQuery}%`;

  // ─── Base conditions ─────────────────────────────────────────────────

  const buildBaseConditions = (): Array<SQL | undefined> => {
    // Type = DOCUMENT
    const conditions: Array<SQL | undefined> = [eq(envelopes.type, EnvelopeType.DOCUMENT)];

    // Folder filter
    if (!includeAllFolders) {
      conditions.push(
        folderId !== undefined ? eq(envelopes.folderId, folderId) : isNull(envelopes.folderId),
      );
    }

    // Period filter
    if (period) {
      const daysAgo = Number.parseInt(period.replace(/d$/, ""), 10);
      const startOfPeriod = DateTime.now().minus({ days: daysAgo }).startOf("day");

      conditions.push(gte(envelopes.createdAt, startOfPeriod.toJSDate()));
    }

    // Sender filter
    if (senderIds && senderIds.length > 0) {
      conditions.push(inArray(envelopes.userId, senderIds));
    }

    // Search filter
    if (hasSearch) {
      conditions.push(
        or(
          ilike(envelopes.title, searchPattern),
          ilike(envelopes.externalId, searchPattern),
          inArray(
            envelopes.id,
            db
              .selectDistinct({ envelopeId: recipients.envelopeId })
              .from(recipients)
              .where(
                or(ilike(recipients.email, searchPattern), ilike(recipients.name, searchPattern)),
              )
              .limit(1000),
          ),
        ),
      );
    }

    return conditions;
  };

  // ─── Shared filter helpers ───────────────────────────────────────────

  const visibilityFilter = () =>
    or(
      inArray(envelopes.visibility, allowedVisibilities),
      eq(envelopes.userId, user.id),
      recipientExists(user.email),
    );

  const teamDeletedFilter = () => {
    const branches = [and(eq(envelopes.teamId, team.id), isNull(envelopes.deletedAt))];

    if (teamEmail) {
      branches.push(
        and(senderEmailIs(teamEmail), isNull(envelopes.deletedAt)),
        recipientExists(teamEmail, isNull(recipients.documentDeletedAt)),
      );
    }

    return or(...branches);
  };

  const accessCondition = (extraBranches: (email: string) => Array<SQL | undefined>) =>
    or(eq(envelopes.teamId, team.id), ...(teamEmail ? extraBranches(teamEmail) : []));

  const forStatus = (...conditions: Array<SQL | undefined>) =>
    and(...buildBaseConditions(), ...conditions);

  // ─── Per-status conditions ───────────────────────────────────────────

  // DRAFT: team-owned drafts visible to the user
  const draftCondition = forStatus(
    eq(envelopes.status, DocumentStatus.DRAFT),
    teamDeletedFilter(),
    visibilityFilter(),
    accessCondition((email) => [senderEmailIs(email)]),
  );

  // PENDING: team-owned pending + team-email signed-pending docs
  const pendingCondition = forStatus(
    eq(envelopes.status, DocumentStatus.PENDING),
    teamDeletedFilter(),
    visibilityFilter(),
    accessCondition((email) => [
      senderEmailIs(email),
      recipientExists(
        email,
        and(
          eq(recipients.signingStatus, SigningStatus.SIGNED),
          ne(recipients.role, RecipientRole.CC),
        ),
      ),
    ]),
  );

  // COMPLETED: team-owned completed + team-email received completed
  const completedCondition = forStatus(
    eq(envelopes.status, DocumentStatus.COMPLETED),
    teamDeletedFilter(),
    visibilityFilter(),
    accessCondition((email) => [senderEmailIs(email), recipientExists(email)]),
  );

  // REJECTED: team-owned rejected + team-email rejected docs
  const rejectedCondition = forStatus(
    eq(envelopes.status, DocumentStatus.REJECTED),
    teamDeletedFilter(),
    visibilityFilter(),
    accessCondition((email) => [
      senderEmailIs(email),
      recipientExists(email, eq(recipients.signingStatus, SigningStatus.REJECTED)),
    ]),
  );

  // CANCELLED: team-owned cancelled + team-email received cancelled docs
  const cancelledCondition = forStatus(
    eq(envelopes.status, DocumentStatus.CANCELLED),
    teamDeletedFilter(),
    visibilityFilter(),
    accessCondition((email) => [senderEmailIs(email), recipientExists(email)]),
  );

  // EXPIRED: pending docs visible to the team/user with at least one expired, unsigned recipient.
  // Access control mirrors the EXPIRED branch in findDocuments so the count matches the listing.
  const expiredCondition = forStatus(
    eq(envelopes.status, DocumentStatus.PENDING),
    teamDeletedFilter(),
    visibilityFilter(),
    hasExpiredRecipient(),
    accessCondition((email) => [senderEmailIs(email), recipientExists(email)]),
  );

  // INBOX: non-draft docs where team email is a NOT_SIGNED, non-CC recipient
  // Returns 0 if the team has no team email.
  const inboxCondition = teamEmail
    ? forStatus(
        ne(envelopes.status, DocumentStatus.DRAFT),
        visibilityFilter(),
        recipientExists(
          teamEmail,
          and(
            isNull(recipients.documentDeletedAt),
            eq(recipients.signingStatus, SigningStatus.NOT_SIGNED),
            ne(recipients.role, RecipientRole.CC),
          ),
        ),
      )
    : null;

  // ─── Execute all counts in parallel ──────────────────────────────────

  const [draft, pending, completed, rejected, cancelled, expired, inbox] = await Promise.all([
    cappedCount(draftCondition),
    cappedCount(pendingCondition),
    cappedCount(completedCondition),
    cappedCount(rejectedCondition),
    cappedCount(cancelledCondition),
    cappedCount(expiredCondition),
    inboxCondition ? cappedCount(inboxCondition) : Promise.resolve(0),
  ]);

  // `expired` is intentionally excluded from `all` — it overlaps PENDING.
  const all = Math.min(draft + pending + completed + rejected + cancelled + inbox, STATS_COUNT_CAP);

  const stats: Record<ExtendedDocumentStatus, number> = {
    [ExtendedDocumentStatus.DRAFT]: draft,
    [ExtendedDocumentStatus.PENDING]: pending,
    [ExtendedDocumentStatus.COMPLETED]: completed,
    [ExtendedDocumentStatus.REJECTED]: rejected,
    [ExtendedDocumentStatus.CANCELLED]: cancelled,
    [ExtendedDocumentStatus.EXPIRED]: expired,
    [ExtendedDocumentStatus.INBOX]: inbox,
    [ExtendedDocumentStatus.ALL]: all,
  };

  return stats;
};
