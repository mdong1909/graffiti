import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { DocumentSource } from "@graffiti/shared/records/enums.ts";
import {
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import type { Team, TeamEmail } from "@graffiti/shared/records/rows.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import { maskSigningTokens } from "@graffiti/shared/utils/mask-signing-tokens.ts";
import type { SQL } from "drizzle-orm";
import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { DateTime } from "luxon";
import { match } from "ts-pattern";

import { db } from "../../../../db/client";
import { envelopes, recipients, users } from "../../../../db/schema/index";
import { getTeamById } from "../../../server/team/get-team";
import { DEFAULT_DOCUMENT_SORT, DEFAULT_SORT_DIRECTION } from "./document-sort";
import type { DocumentSortKey, SortDirection } from "./document-sort";
import { hasExpiredRecipient, recipientExists, senderEmailIs } from "./query-helpers.server";

export type PeriodSelectorValue = "" | "7d" | "14d" | "30d";

export type FindDocumentsOptions = {
  userId: number;
  teamId?: number;
  source?: DocumentSource;
  status?: ExtendedDocumentStatus;
  page?: number;
  perPage?: number;
  sortBy?: DocumentSortKey;
  sortDirection?: SortDirection;
  period?: PeriodSelectorValue;
  senderIds?: Array<number>;
  query?: string;
  folderId?: string;
  /**
   * Ignore `folderId` and return envelopes from every folder, including the root.
   * The app has no folder navigation, so its documents list must not hide foldered envelopes.
   */
  includeAllFolders?: boolean;
  /**
   * When true, restrict results to envelopes with at least one recipient whose signing
   * link has expired. Orthogonal to `status` — applied additively.
   */
  hasExpiredRecipients?: boolean;
  /**
   * When true (default), use a windowed count that caps early for faster pagination.
   * When false, use a full COUNT(*) for exact totals — preferred for external API consumers.
   */
  useWindowedCount?: boolean;
};

/**
 * The number of pages ahead of the current page we'll scan for pagination.
 *
 * Instead of COUNT(*) over the entire result set (which must scan all qualifying rows),
 * we fetch at most `offset + COUNT_WINDOW_SIZE * perPage + 1` IDs. This lets Postgres
 * stop early once it has enough rows. The offset ensures the count always reaches past
 * the current page, and the window provides look-ahead for the pagination UI.
 */
const COUNT_WINDOW_SIZE = 100;

/**
 * Cap for the recipient search subquery. When searching by recipient email/name,
 * we pre-compute matching envelope IDs up to this limit. This prevents
 * pathological cases where a broad search (e.g. "gmail") matches millions of
 * recipients and causes a heap scan.
 */
const RECIPIENT_SEARCH_CAP = 1000;

export const findDocuments = async ({
  userId,
  teamId,
  source,
  status = ExtendedDocumentStatus.ALL,
  page = 1,
  perPage = 10,
  sortBy = DEFAULT_DOCUMENT_SORT,
  sortDirection = DEFAULT_SORT_DIRECTION,
  period,
  senderIds,
  query = "",
  folderId,
  includeAllFolders = false,
  hasExpiredRecipients,
  useWindowedCount = true,
}: FindDocumentsOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { id: true, email: true, name: true },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
    });
  }

  let team = null;

  if (teamId !== undefined) {
    team = await getTeamById({ userId, teamId });
  }

  const searchQuery = query.trim();

  const hasSearch = searchQuery.length > 0;
  const searchPattern = `%${searchQuery}%`;

  // ─── Base conditions common to every path ────────────────────────────
  //
  // Every code path starts from these: Envelope rows filtered by type,
  // folder, period, sender, source, template, and search.

  const buildBaseConditions = () => {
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

    // Source filter
    if (source) {
      conditions.push(eq(envelopes.source, source));
    }

    // Search filter: title, externalId, or recipient match via capped subquery
    if (hasSearch) {
      conditions.push(
        or(
          ilike(envelopes.title, searchPattern),
          ilike(envelopes.externalId, searchPattern),
          // Capped recipient search subquery (uses trigram indexes)
          inArray(
            envelopes.id,
            db
              .selectDistinct({ envelopeId: recipients.envelopeId })
              .from(recipients)
              .where(
                or(ilike(recipients.email, searchPattern), ilike(recipients.name, searchPattern)),
              )
              .limit(RECIPIENT_SEARCH_CAP),
          ),
        ),
      );
    }

    // Expired recipient filter (orthogonal to status, additive)
    if (hasExpiredRecipients) {
      conditions.push(hasExpiredRecipient());
    }

    return conditions;
  };

  // ─── Personal path filters ───────────────────────────────────────────

  // Deleted filter: owned → deletedAt IS NULL, received → documentDeletedAt IS NULL
  const personalDeletedFilter = () =>
    or(
      and(eq(envelopes.userId, user.id), isNull(envelopes.deletedAt)),
      recipientExists(user.email, isNull(recipients.documentDeletedAt)),
    );

  const buildPersonalCondition = (): SQL | undefined => {
    return match<ExtendedDocumentStatus, SQL | undefined>(status)
      .with(ExtendedDocumentStatus.ALL, () =>
        and(
          personalDeletedFilter(),
          or(
            eq(envelopes.userId, user.id),
            and(
              inArray(envelopes.status, [
                DocumentStatus.COMPLETED,
                DocumentStatus.PENDING,
                DocumentStatus.CANCELLED,
              ]),
              recipientExists(user.email),
            ),
          ),
        ),
      )
      .with(ExtendedDocumentStatus.INBOX, () =>
        and(
          ne(envelopes.status, DocumentStatus.DRAFT),
          // Single EXISTS check: the recipient must be NOT_SIGNED, non-CC, and
          // not soft-deleted. This replaces the previous personalDeletedFilter +
          // separate recipientExists pair, eliminating a hashed SubPlan that
          // materialised all recipient rows for this email (~125k for heavy users).
          recipientExists(
            user.email,
            and(
              isNull(recipients.documentDeletedAt),
              eq(recipients.signingStatus, SigningStatus.NOT_SIGNED),
              ne(recipients.role, RecipientRole.CC),
            ),
          ),
        ),
      )
      .with(ExtendedDocumentStatus.DRAFT, () =>
        and(
          eq(envelopes.userId, user.id),
          isNull(envelopes.deletedAt),
          eq(envelopes.status, DocumentStatus.DRAFT),
        ),
      )
      .with(ExtendedDocumentStatus.PENDING, () =>
        and(
          eq(envelopes.status, DocumentStatus.PENDING),
          personalDeletedFilter(),
          or(
            eq(envelopes.userId, user.id),
            recipientExists(
              user.email,
              and(
                eq(recipients.signingStatus, SigningStatus.SIGNED),
                ne(recipients.role, RecipientRole.CC),
              ),
            ),
          ),
        ),
      )
      .with(ExtendedDocumentStatus.COMPLETED, () =>
        and(
          eq(envelopes.status, DocumentStatus.COMPLETED),
          personalDeletedFilter(),
          or(eq(envelopes.userId, user.id), recipientExists(user.email)),
        ),
      )
      .with(ExtendedDocumentStatus.REJECTED, () =>
        and(
          eq(envelopes.status, DocumentStatus.REJECTED),
          personalDeletedFilter(),
          or(
            eq(envelopes.userId, user.id),
            recipientExists(user.email, eq(recipients.signingStatus, SigningStatus.REJECTED)),
          ),
        ),
      )
      .with(ExtendedDocumentStatus.CANCELLED, () =>
        and(
          eq(envelopes.status, DocumentStatus.CANCELLED),
          personalDeletedFilter(),
          or(eq(envelopes.userId, user.id), recipientExists(user.email)),
        ),
      )
      .with(ExtendedDocumentStatus.EXPIRED, () =>
        and(
          eq(envelopes.status, DocumentStatus.PENDING),
          personalDeletedFilter(),
          hasExpiredRecipient(),
          or(eq(envelopes.userId, user.id), recipientExists(user.email)),
        ),
      )
      .exhaustive();
  };

  // ─── Team path filters ───────────────────────────────────────────────

  const buildTeamCondition = (
    teamData: Team & { teamEmail: TeamEmail | null },
  ): SQL | null | undefined => {
    const teamEmail = teamData.teamEmail?.email ?? null;

    // Deleted filter for team path
    const teamDeletedFilter = () => {
      const branches = [and(eq(envelopes.teamId, teamData.id), isNull(envelopes.deletedAt))];

      if (teamEmail) {
        branches.push(
          and(senderEmailIs(teamEmail), isNull(envelopes.deletedAt)),
          recipientExists(teamEmail, isNull(recipients.documentDeletedAt)),
        );
      }

      return or(...branches);
    };

    const accessCondition = (extraBranches: (email: string) => Array<SQL | undefined>) =>
      or(eq(envelopes.teamId, teamData.id), ...(teamEmail ? extraBranches(teamEmail) : []));

    return match<ExtendedDocumentStatus, SQL | null | undefined>(status)
      .with(ExtendedDocumentStatus.ALL, () =>
        and(
          teamDeletedFilter(),
          accessCondition((email) => [
            senderEmailIs(email),
            and(ne(envelopes.status, DocumentStatus.DRAFT), recipientExists(email)),
          ]),
        ),
      )
      .with(ExtendedDocumentStatus.INBOX, () => {
        if (!teamEmail) {
          return null;
        }

        return and(
          ne(envelopes.status, DocumentStatus.DRAFT),
          // Single EXISTS check: the team-email recipient must be NOT_SIGNED,
          // non-CC, and not soft-deleted. Replaces teamDeletedFilter + separate
          // recipientExists, eliminating a hashed SubPlan (~79k rows).
          recipientExists(
            teamEmail,
            and(
              isNull(recipients.documentDeletedAt),
              eq(recipients.signingStatus, SigningStatus.NOT_SIGNED),
              ne(recipients.role, RecipientRole.CC),
            ),
          ),
        );
      })
      .with(ExtendedDocumentStatus.DRAFT, () =>
        and(
          eq(envelopes.status, DocumentStatus.DRAFT),
          teamDeletedFilter(),
          accessCondition((email) => [senderEmailIs(email)]),
        ),
      )
      .with(ExtendedDocumentStatus.PENDING, () =>
        and(
          eq(envelopes.status, DocumentStatus.PENDING),
          teamDeletedFilter(),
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
        ),
      )
      .with(ExtendedDocumentStatus.COMPLETED, () =>
        and(
          eq(envelopes.status, DocumentStatus.COMPLETED),
          teamDeletedFilter(),
          accessCondition((email) => [senderEmailIs(email), recipientExists(email)]),
        ),
      )
      .with(ExtendedDocumentStatus.REJECTED, () =>
        and(
          eq(envelopes.status, DocumentStatus.REJECTED),
          teamDeletedFilter(),
          accessCondition((email) => [
            senderEmailIs(email),
            recipientExists(email, eq(recipients.signingStatus, SigningStatus.REJECTED)),
          ]),
        ),
      )
      .with(ExtendedDocumentStatus.CANCELLED, () =>
        and(
          eq(envelopes.status, DocumentStatus.CANCELLED),
          teamDeletedFilter(),
          accessCondition((email) => [senderEmailIs(email), recipientExists(email)]),
        ),
      )
      .with(ExtendedDocumentStatus.EXPIRED, () =>
        and(
          eq(envelopes.status, DocumentStatus.PENDING),
          teamDeletedFilter(),
          hasExpiredRecipient(),
          accessCondition((email) => [senderEmailIs(email), recipientExists(email)]),
        ),
      )
      .exhaustive();
  };

  // ─── Assemble and execute ────────────────────────────────────────────

  const accessCondition = team ? buildTeamCondition(team) : buildPersonalCondition();

  if (accessCondition === null) {
    return {
      data: [],
      count: 0,
      currentPage: Math.max(page, 1),
      perPage,
      totalPages: 0,
    };
  }

  const whereClause = and(...buildBaseConditions(), accessCondition);

  const offset = Math.max(page - 1, 0) * perPage;

  const orderFn = sortDirection === "asc" ? asc : desc;

  // Data query: paginated, keeping the id tie-breaker so pages are stable.
  const dataQuery = db
    .select({ id: envelopes.id })
    .from(envelopes)
    .where(whereClause)
    .orderBy(orderFn(getSortExpression(sortBy)), orderFn(envelopes.id))
    .limit(perPage)
    .offset(offset);

  // Count query: either windowed (fast, capped) or full (exact, for API consumers).
  const baseCountQuery = db.select({ id: envelopes.id }).from(envelopes).where(whereClause);

  const countQuery = useWindowedCount
    ? db
        .select({ total: count() })
        .from(baseCountQuery.limit(offset + COUNT_WINDOW_SIZE * perPage + 1).as("windowed"))
    : db.select({ total: count() }).from(baseCountQuery.as("filtered"));

  const [dataResult, [countResult]] = await Promise.all([dataQuery, countQuery]);

  const ids = dataResult.map((row) => row.id);

  const totalCount = useWindowedCount
    ? Math.min(Number(countResult.total ?? 0), offset + COUNT_WINDOW_SIZE * perPage)
    : Number(countResult.total ?? 0);

  // ─── Hydrate with relations ──────────────────────────────────────────

  if (ids.length === 0) {
    return {
      data: [],
      count: totalCount,
      currentPage: Math.max(page, 1),
      perPage,
      totalPages: Math.ceil(totalCount / perPage),
    };
  }

  const data = await db.query.envelopes.findMany({
    where: inArray(envelopes.id, ids),
    with: {
      user: { columns: { id: true, name: true, email: true } },
      recipients: true,
      team: { columns: { id: true, url: true } },
      envelopeItems: {
        columns: { id: true, envelopeId: true, title: true, order: true },
      },
    },
  });

  // Preserve ordering from the data query
  const idOrder = new Map(ids.map((id, index) => [id, index]));
  data.sort((a, b) => (idOrder.get(a.id) ?? 0) - (idOrder.get(b.id) ?? 0));

  const canSend = team !== null && hasPermission(team.currentTeamRole, "esignature.send");

  const maskedData = data.map((document) => ({
    ...document,
    recipients: maskSigningTokens(document.recipients, {
      userEmail: user.email,
      canSend,
    }),
  }));

  return {
    data: maskedData,
    count: totalCount,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(totalCount / perPage),
  } satisfies FindResultResponse<typeof data>;
};

/** Matches what each column shows: words ignore capitals, and recipients count how many there are. */
const getSortExpression = (sortBy: DocumentSortKey): SQL =>
  match(sortBy)
    .with("title", () => sql`lower(${envelopes.title})`)
    // As text: the enum's own order is the order its values were added in.
    .with("status", () => sql`${envelopes.status}::text`)
    .with(
      "recipients",
      () =>
        sql`(${db
          .select({
            total: count(),
          })
          .from(recipients)
          .where(eq(recipients.envelopeId, envelopes.id))})`,
    )
    .with(
      "sender",
      () =>
        sql`(${db
          .select({
            name: sql`lower(coalesce(${users.name}, ${users.email}))`,
          })
          .from(users)
          .where(eq(users.id, envelopes.userId))})`,
    )
    .with("createdAt", () => sql`${envelopes.createdAt}`)
    .exhaustive();
