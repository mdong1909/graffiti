import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { createContext, use } from "react";

import type { IssueMemberRow } from "./views";

/** The estate's members, for their pictures. Someone who left has only their initials. */
export const IssueMembersContext = createContext<ReadonlyArray<IssueMemberRow>>([]);

type PersonFaceProps = {
  userId: number | null;
  name: string;
  size?: number;
  /** Says who it is where no name is beside it. */
  isAlone?: boolean;
};

export const PersonFace = ({ userId, name, size = 28, isAlone = false }: PersonFaceProps) => {
  const member = use(IssueMembersContext).find((each) => each.userId === userId);

  return (
    <AccountAvatar
      name={name}
      src={formatAvatarUrl(member?.avatarImageId)}
      size={size}
      aria-label={isAlone ? name : undefined}
    />
  );
};
