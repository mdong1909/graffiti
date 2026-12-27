import { DocumentStatus, IssueStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { and, asc, eq, inArray, isNull, ne, not, notExists } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import {
  envelopeItems,
  envelopes,
  issueFiles,
  issues,
  issueTenders,
  recipients,
  estates,
  tenders,
} from "../../../db/schema/index";
import { isClosed } from "../tenders/is-closed.server";
import { LINKED_PROGRESS_KINDS, SIGNING_CLOSURES } from "./events";

type Progress = {
  kind: string;
  estateId: number;
  /** The tender's id, or the envelope's. */
  thingId: string;
  /** An issue this very event opened, which has nothing to catch up on and would only turn unread for its owner. */
  openedId?: string;
};

/**
 * Tells the issues that link a tender or a contract that it moved, in the transaction that reported it. An issue whose
 * signing request ends is done, unless another one on it is still out for signing, or a tender still takes bids. Answers with the issues
 * that closes, for `recordEvent` to report.
 */
export const reportProgress = async (tx: Tx, { kind, estateId, thingId, openedId }: Progress) => {
  if (!LINKED_PROGRESS_KINDS.includes(kind)) {
    return [];
  }

  // The lock the event's own row takes, before the issues' as everywhere else, so removing a member can't deadlock with it.
  await tx
    .select({
      id: estates.id,
    })
    .from(estates)
    .where(eq(estates.id, estateId))
    .for("key share");

  const now = new Date();
  const linkedIds = kind.startsWith("tenders.")
    ? selectTenderIssues(tx, thingId)
    : selectContractIssues(tx, thingId);
  const locked = await tx
    .select({
      id: issues.id,
      title: issues.title,
      status: issues.status,
    })
    .from(issues)
    .where(
      and(
        eq(issues.estateId, estateId),
        inArray(issues.id, linkedIds),
        openedId === undefined ? undefined : ne(issues.id, openedId),
      ),
    )
    .orderBy(asc(issues.id))
    .for("no key update");

  // Asked again under the locks: one that was being unlinked had its link when the query above began.
  const stillLinked = new Set((await linkedIds).map(({ id }) => id));
  const linked = locked.filter(({ id }) => stillLinked.has(id));

  if (linked.length === 0) {
    return [];
  }

  await tx
    .update(issues)
    .set({
      lastUpdateAt: now,
    })
    .where(
      inArray(
        issues.id,
        linked.map(({ id }) => id),
      ),
    );

  const closure = Object.entries(SIGNING_CLOSURES).find(([event]) => event === kind)?.[1];

  if (!closure) {
    return [];
  }

  // Asked under the issues' locks, so of two contracts completed at once the second sees the first.
  const stillGoing = await findUnsettledIssues(
    tx,
    linked.map(({ id }) => id),
  );
  const done = linked.filter(
    ({ id, status }) => status !== IssueStatus.DONE && !stillGoing.has(id),
  );

  await tx
    .update(issues)
    .set({
      status: IssueStatus.DONE,
      closedAt: now,
      closedById: null,
    })
    .where(
      inArray(
        issues.id,
        done.map(({ id }) => id),
      ),
    );

  return done.map(({ id, title }) => ({ id, title, kind: closure }));
};

const selectTenderIssues = (tx: Tx, tenderId: string) =>
  tx
    .select({
      id: issueTenders.issueId,
    })
    .from(issueTenders)
    .where(eq(issueTenders.tenderId, tenderId));

const selectContractIssues = (tx: Tx, envelopeId: string) =>
  tx
    .select({
      id: issueFiles.issueId,
    })
    .from(issueFiles)
    .innerJoin(envelopeItems, eq(envelopeItems.fileId, issueFiles.fileId))
    .where(eq(envelopeItems.envelopeId, envelopeId));

/** The ones among `issueIds` with a contract still out for signing or a tender still taking bids. */
export const findUnsettledIssues = async (tx: Tx, issueIds: ReadonlyArray<string>) => {
  const bidding = await tx
    .select({
      issueId: issueTenders.issueId,
    })
    .from(issueTenders)
    .innerJoin(tenders, eq(tenders.id, issueTenders.tenderId))
    .where(and(inArray(issueTenders.issueId, [...issueIds]), not(isClosed)));
  const signing = await tx
    .select({
      issueId: issueFiles.issueId,
    })
    .from(issueFiles)
    .innerJoin(envelopeItems, eq(envelopeItems.fileId, issueFiles.fileId))
    .innerJoin(envelopes, eq(envelopes.id, envelopeItems.envelopeId))
    .where(
      and(
        inArray(issueFiles.issueId, [...issueIds]),
        eq(envelopes.status, DocumentStatus.PENDING),
        isNull(envelopes.deletedAt),
        // A refusal ends signing immediately. The sealing job changes the envelope status later.
        notExists(
          tx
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
      ),
    );

  return new Set([...bidding, ...signing].map(({ issueId }) => issueId));
};
