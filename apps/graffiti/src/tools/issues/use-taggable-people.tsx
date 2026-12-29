import { use } from "react";

import { useSession } from "../../client/auth/session";
import { IssueMembersContext, PersonFace } from "./person-face";
import { seesIssue } from "./sees-issue";
import type { IssueRow } from "./views";

/**
 * Whoever the viewer can tag in an update: everyone else who sees the issue. A contractor isn't sent the estate's
 * members, and tags whoever is on the issue: its owner and followers, which everyone who commented is.
 */
export const useTaggablePeople = (issue: IssueRow) => {
  const { user } = useSession();

  const members = use(IssueMembersContext);
  const people =
    members.length > 0 ? members.filter((member) => seesIssue(member, issue)) : getPeopleOn(issue);

  return people
    .filter(({ userId }) => userId !== user.id)
    .map(({ userId, name }) => ({
      id: String(userId),
      name,
      face: <PersonFace userId={userId} name={name} />,
    }));
};

const getPeopleOn = ({ ownerId, ownerName, followers }: IssueRow) =>
  [
    { userId: ownerId, name: ownerName },
    ...followers.filter(({ userId }) => userId !== ownerId),
  ].filter(({ name }) => name !== HIDDEN_NAME);

/** What a contractor is sent for a person whose only name is their email address. A tag of it would reach nobody. */
const HIDDEN_NAME = "someone";
