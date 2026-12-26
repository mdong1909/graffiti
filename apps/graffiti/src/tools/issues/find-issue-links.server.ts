import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { and, asc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { issues, issueTenders } from "../../../db/schema/index";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import { findFileEnvelopes } from "../esignature/documents/find-file-envelopes.server";
import { findSigningProgress } from "../esignature/documents/find-signing-progress.server";
import { getDay } from "../files/file-status";
import { findTenders } from "../tenders/find-tenders.server";
import { formatIssuePath } from "./paths";

/** Where each issue opens, by id. */
export const findIssueLinks = async (teamId: number, ids: ReadonlyArray<string>) => {
  if (ids.length === 0) {
    return new Map<string, string>();
  }

  const rows = await db
    .select({
      id: issues.id,
      number: issues.number,
    })
    .from(issues)
    .where(and(eq(issues.teamId, teamId), inArray(issues.id, [...ids])));

  return new Map(rows.map(({ id, number }) => [id, formatIssuePath(number)]));
};

/** The tenders on an issue, the first linked first, as they stand now. */
export const findIssueTenders = async (teamId: number, issueId: string) => {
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

  const [tenders, timeZone] = await Promise.all([
    findTenders(
      teamId,
      linked.map(({ id }) => id),
    ),
    getEstateTimeZone(teamId),
  ]);

  return linked.flatMap(({ id }) => {
    const tender = tenders.find((each) => each.id === id);

    return tender
      ? {
          id,
          title: tender.title,
          /** `YYYY-MM-DD`. */
          closesOn: getDay(new Date(tender.closesAt), timeZone),
          isClosed: tender.isClosed,
          bidCount: tender.bidCount,
        }
      : [];
  });
};

type FindIssueContractsOptions = {
  teamId: number;
  viewer: {
    id: number;
    canSend: boolean;
  };
  files: ReadonlyArray<{ id: string; name: string; signedAt: Date | null }>;
};

/** Which of an issue's files are contracts, and how their signing stands. A file only being prepared isn't one yet. */
export const findIssueContracts = async ({ teamId, viewer, files }: FindIssueContractsOptions) => {
  if (files.length === 0) {
    return [];
  }

  const requests = await findFileEnvelopes(files.map(({ id }) => id));
  const [progress, timeZone] = await Promise.all([
    findSigningProgress({
      envelopeIds: [...requests.values()].map(({ envelopeId }) => envelopeId),
      teamId,
      viewer,
    }),
    getEstateTimeZone(teamId),
  ]);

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
