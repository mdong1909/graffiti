import { ISSUE_STATUS_NAMES, ISSUE_STATUS_TONES } from "@graffiti/shared/issues/issueStatus.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { and, asc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { issues, issueTenders } from "../../../db/schema/index";
import type { Thing } from "../define-thing";
import { findFileEnvelopes } from "../esignature/documents/find-file-envelopes.server";
import { findSigningProgress } from "../esignature/documents/find-signing-progress.server";
import { getDay } from "../files/file-status";
import { findTenderSummaries } from "../tenders/find-tenders.server";
import { formatIssuePath } from "./paths";

/** Where each issue opens and how it stands, by id. */
export const findIssueThings = async (estateId: number, ids: ReadonlyArray<string>) => {
  if (ids.length === 0) {
    return new Map<string, Thing>();
  }

  const rows = await db
    .select({
      id: issues.id,
      number: issues.number,
      title: issues.title,
      status: issues.status,
    })
    .from(issues)
    .where(and(eq(issues.estateId, estateId), inArray(issues.id, [...ids])));

  return new Map(
    rows.map(({ id, number, title, status }): [string, Thing] => [
      id,
      {
        title,
        href: formatIssuePath(number),
        state: { label: ISSUE_STATUS_NAMES[status], tone: ISSUE_STATUS_TONES[status] },
      },
    ]),
  );
};

type FindIssueTendersOptions = {
  estateId: number;
  issueId: string;
  /** The estate's. */
  timeZone: string;
};

/** The tenders on an issue, the first linked first, as they stand now. */
export const findIssueTenders = async ({
  estateId,
  issueId,
  timeZone,
}: FindIssueTendersOptions) => {
  const linked = await db
    .select({
      id: issueTenders.tenderId,
    })
    .from(issueTenders)
    .where(eq(issueTenders.issueId, issueId))
    .orderBy(asc(issueTenders.createdAt), asc(issueTenders.tenderId));

  if (linked.length === 0) {
    return [];
  }

  const tenders = await findTenderSummaries(
    estateId,
    linked.map(({ id }) => id),
  );

  return linked.flatMap(({ id }) => {
    const tender = tenders.find((each) => each.id === id);

    return tender
      ? {
          id,
          title: tender.title,
          /** `YYYY-MM-DD`. */
          closesOn: getDay(tender.closesAt, timeZone),
          isClosed: tender.isClosed,
          bidCount: tender.bidCount,
        }
      : [];
  });
};

type FindIssueContractsOptions = {
  estateId: number;
  /** The estate's. */
  timeZone: string;
  viewer: {
    id: number;
    canSend: boolean;
  };
  files: ReadonlyArray<{ id: string; name: string; signedAt: Date | null }>;
};

/** Which of an issue's files are contracts, and how their signing stands. A file only being prepared isn't one yet. */
export const findIssueContracts = async ({
  estateId,
  timeZone,
  viewer,
  files,
}: FindIssueContractsOptions) => {
  if (files.length === 0) {
    return [];
  }

  const requests = await findFileEnvelopes(files.map(({ id }) => id));
  const progress = await findSigningProgress({
    envelopeIds: [...requests.values()].map(({ envelopeId }) => envelopeId),
    estateId,
    viewer,
  });

  return files.flatMap(({ id, name, signedAt }) => {
    const request = requests.get(id);
    const status = signedAt ? DocumentStatus.COMPLETED : request?.status;
    const signing = request && progress.get(request.envelopeId);

    return status && status !== DocumentStatus.DRAFT
      ? {
          /** The file's. */
          id,
          name,
          status,
          signedCount: signing?.signedCount ?? 0,
          signerCount: signing?.signerCount ?? 0,
          isYourTurn: signing?.isYourTurn ?? false,
          /** `YYYY-MM-DD`. */
          signedOn: signedAt && getDay(signedAt, timeZone),
        }
      : [];
  });
};
