import { use } from "react";

import { useSession } from "../../client/auth/session";
import { IssueMembersContext, PersonFace } from "./person-face";
import { seesIssue } from "./sees-issue";
import type { IssueRow } from "./views";

/** Whoever the viewer can tag in an update: everyone else who sees the issue. */
export const useTaggablePeople = (issue: IssueRow) => {
  const { user } = useSession();

  return use(IssueMembersContext)
    .filter((member) => member.userId !== user.id && seesIssue(member, issue))
    .map(({ userId, name }) => ({
      id: String(userId),
      name,
      face: <PersonFace userId={userId} name={name} />,
    }));
};
