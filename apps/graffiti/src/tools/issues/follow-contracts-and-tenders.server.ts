import { DocumentStatus, IssueStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import {
  and,
  asc,
  eq,
  exists,
  gt,
  inArray,
  isNotNull,
  isNull,
  ne,
  not,
  notExists,
  sql,
} from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  envelopeItems,
  envelopes,
  events,
  issueFiles,
  issues,
  issueTenders,
  recipients,
  tenders,
} from "../../../db/schema/index";
import { openIssueFor, recordEvent } from "../../server/events/record-event";
import { isClosed } from "../tenders/is-closed.server";
import { SIGNING_CLOSURES } from "./events";
import { lockTeam } from "./insert-issue.server";
import { findUnsettledIssues } from "./report-progress.server";

/**
 * Closes the issues of tenders whose bidding has ended, and opens one for each contract out for signing and tender
 * taking bids that has none: one from before they got issues, or one that was taken off its issue.
 */
export const followContractsAndTenders = async () => {
  await closeIssuesOfEndedTenders();

  for (const { estateId, thingId } of await findUnfollowed(db)) {
    await db.transaction(async (tx) => {
      await lockTeam(tx, estateId);

      // It could have ended, or got an issue, while this waited.
      const [thing] = await findUnfollowed(tx, thingId);

      if (thing) {
        await openIssueFor(tx, thing);
      }
    });
  }
};

/** The part of it that closes issues, which the demo seed runs without opening one for each contract it finds. */
export const closeIssuesOfEndedTenders = async () => {
  for (const tender of await findJustClosed()) {
    await db.transaction(async (tx) => await closeIssues(tx, tender));
  }
};

type ClosedTender = Pick<typeof tenders.$inferSelect, "id" | "estateId" | "title" | "createdById">;

/** Only the last day's, so a tender from long ago that someone links closes nothing. */
const findJustClosed = async (): Promise<Array<ClosedTender>> =>
  await db
    .select({
      id: tenders.id,
      estateId: tenders.estateId,
      title: tenders.title,
      createdById: tenders.createdById,
    })
    .from(tenders)
    .where(
      and(
        isClosed,
        gt(tenders.closesAt, sql`clock_timestamp() - interval '1 day'`),
        exists(
          db
            .select({
              id: issueTenders.issueId,
            })
            .from(issueTenders)
            .innerJoin(issues, eq(issues.id, issueTenders.issueId))
            .where(
              and(
                eq(issueTenders.tenderId, tenders.id),
                ne(issues.status, IssueStatus.DONE),
                wasLinkedInTime,
              ),
            ),
        ),
      ),
    );

/** Each issue on its own, since one can have something else under way while another has nothing. */
const closeIssues = async (
  tx: Tx,
  { id: tenderId, estateId, title, createdById }: ClosedTender,
) => {
  await lockTeam(tx, estateId);

  const linked = await tx
    .select({
      id: issues.id,
      title: issues.title,
    })
    .from(issueTenders)
    .innerJoin(issues, eq(issues.id, issueTenders.issueId))
    .innerJoin(tenders, eq(tenders.id, issueTenders.tenderId))
    .where(
      and(
        eq(issueTenders.tenderId, tenderId),
        ne(issues.status, IssueStatus.DONE),
        wasLinkedInTime,
        // Closed or reopened since the deadline, it has had its turn, so one that someone reopens stays open.
        notExists(
          tx
            .select({
              id: events.id,
            })
            .from(events)
            .where(
              and(
                eq(events.thingId, issues.id),
                inArray(events.kind, [...ENDING_KINDS]),
                sql`${events.createdAt} at time zone 'UTC' >= ${tenders.closesAt}`,
              ),
            ),
        ),
      ),
    )
    .orderBy(asc(issues.number))
    .for("no key update", { of: issues });
  const unsettled = await findUnsettledIssues(
    tx,
    linked.map(({ id }) => id),
  );

  for (const issue of linked.filter(({ id }) => !unsettled.has(id))) {
    const now = new Date();

    await tx
      .update(issues)
      .set({
        status: IssueStatus.DONE,
        lastUpdateAt: now,
        closedAt: now,
        closedById: null,
      })
      .where(eq(issues.id, issue.id));
    await recordEvent(tx, {
      kind: "issues.biddingEnded",
      estateId,
      actor: null,
      thingId: issue.id,
      data: {
        title: issue.title,
        tenderId,
        tender: title,
      },
      // The bell says that the tender closed.
      knowing: [createdById],
    });
  }
};

const ENDING_KINDS = [
  "issues.finished",
  "issues.reopened",
  "issues.biddingEnded",
  ...Object.values(SIGNING_CLOSURES),
] as const;

/** Before the deadline, which has a time zone, unlike when it was linked. */
const wasLinkedInTime = sql`${issueTenders.createdAt} at time zone 'UTC' < ${tenders.closesAt}`;

/** Every one there is, or only `id` when that still needs an issue. */
const findUnfollowed = async (from: Tx | typeof db, id?: string) => [
  ...(await findUnfollowedTenders(from, id)),
  ...(await findUnfollowedContracts(from, id)),
];

const findUnfollowedTenders = async (from: Tx | typeof db, id: string | undefined) => {
  const found = await from
    .select({
      estateId: tenders.estateId,
      thingId: tenders.id,
    })
    .from(tenders)
    .where(
      and(
        id === undefined ? undefined : eq(tenders.id, id),
        not(isClosed),
        notExists(
          from
            .select({
              id: issueTenders.issueId,
            })
            .from(issueTenders)
            .where(eq(issueTenders.tenderId, tenders.id)),
        ),
      ),
    );

  return found.map((tender) => ({ ...tender, thingType: "tender" as const }));
};

const findUnfollowedContracts = async (from: Tx | typeof db, id: string | undefined) => {
  const found = await from
    .select({
      estateId: envelopes.estateId,
      thingId: envelopes.id,
    })
    .from(envelopes)
    .innerJoin(envelopeItems, eq(envelopeItems.envelopeId, envelopes.id))
    .where(
      and(
        id === undefined ? undefined : eq(envelopes.id, id),
        eq(envelopes.status, DocumentStatus.PENDING),
        isNull(envelopes.deletedAt),
        isNotNull(envelopeItems.fileId),
        // A refusal ended signing, though its status changes later.
        notExists(
          from
            .select({
              id: recipients.id,
            })
            .from(recipients)
            .where(
              and(
                eq(recipients.envelopeId, envelopes.id),
                eq(recipients.signingStatus, SigningStatus.REJECTED),
              ),
            ),
        ),
        notExists(
          from
            .select({
              id: issueFiles.issueId,
            })
            .from(issueFiles)
            .where(eq(issueFiles.fileId, envelopeItems.fileId)),
        ),
      ),
    );

  return found.map((contract) => ({ ...contract, thingType: "contract" as const }));
};
