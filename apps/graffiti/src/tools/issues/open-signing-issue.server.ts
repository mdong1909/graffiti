import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, ne } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { envelopeItems, issueFiles, issues, teamMembers } from "../../../db/schema/index";
import { RECORDING_TIME } from "../../server/events/recording-time";
import { isActiveMember } from "../../server/team/active-member";
import { insertIssue, lockTeam } from "./insert-issue.server";
import { MAX_ISSUE_TITLE } from "./schema";

type SentContract = {
  teamId: number;
  envelopeId: string;
  title: string;
  senderId: number;
};

/**
 * Gives the sender an issue for a contract that goes out for signing, unless an unfinished one links it already. Answers with the
 * new issue, for `recordEvent` to report. It closes when signing ends, as does any issue that links the contract.
 */
export const openSigningIssue = async (
  tx: Tx,
  { teamId, envelopeId, title, senderId }: SentContract,
) => {
  // Linking a file and finishing an issue take it too, so neither can happen between the check and the new issue.
  await lockTeam(tx, teamId);

  const [{ fileId }] = await tx
    .select({
      fileId: envelopeItems.fileId,
    })
    .from(envelopeItems)
    .where(eq(envelopeItems.envelopeId, envelopeId));
  const [followed] = await tx
    .select({
      id: issues.id,
    })
    .from(issues)
    .innerJoin(issueFiles, eq(issueFiles.issueId, issues.id))
    .where(
      and(
        eq(issues.teamId, teamId),
        eq(issueFiles.fileId, fileId),
        ne(issues.status, IssueStatus.DONE),
      ),
    )
    .limit(1);

  if (followed) {
    return null;
  }

  // They could have left since they were allowed to send, and an open issue needs somebody.
  const [sender] = await tx
    .select({
      userId: teamMembers.userId,
    })
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.userId, senderId),
        isActiveMember(teamMembers),
      ),
    );
  const issueTitle = getSigningIssueTitle(title);
  const id = await insertIssue(tx, {
    teamId,
    createdById: senderId,
    ownerId: sender?.userId,
    title: issueTitle,
    status: IssueStatus.DOING,
  });

  await tx.insert(issueFiles).values({
    issueId: id,
    fileId,
    createdAt: RECORDING_TIME,
  });

  return {
    id,
    title: issueTitle,
  };
};

/** A long name is cut short, so that the issue can still be renamed. */
const getSigningIssueTitle = (contract: string) => {
  const room = MAX_ISSUE_TITLE - "Get  signed".length;
  const name = contract.length > room ? `${contract.slice(0, room - 1)}…` : contract;

  return `Get ${name} signed`;
};
