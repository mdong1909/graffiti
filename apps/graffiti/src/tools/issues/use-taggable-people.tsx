import { use } from "react";

import { useSession } from "../../client/auth/session";
import { IssueMembersContext, PersonFace } from "./person-face";

/** Whoever the viewer can tag in an update: everyone else in the estate. */
export const useTaggablePeople = () => {
  const { user } = useSession();

  return use(IssueMembersContext)
    .filter(({ userId }) => userId !== user.id)
    .map(({ userId, name }) => ({
      id: String(userId),
      name,
      face: <PersonFace userId={userId} name={name} />,
    }));
};
