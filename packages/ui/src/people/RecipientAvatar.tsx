import { RecipientStatusType } from "@graffiti/client/recipient-type.ts";
import type { MantineColor } from "@mantine/core";
import { CheckCircleIcon } from "@phosphor-icons/react";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { AvatarBadge } from "../AvatarBadge.tsx";

export type RecipientAvatarProps = {
  /** Someone added by email alone has no name yet, so their email stands in for it. */
  recipient: { name: string; email: string };
  status: RecipientStatusType;
  /** Its width in pixels. */
  size?: number | undefined;
};

/**
 * Someone a document was sent to, tinted by how far they've got with it, with a check in the corner
 * once they've signed. The rest is only color, so say their status in words nearby, as the documents
 * list does on hover.
 */
export const RecipientAvatar = ({ recipient, status, size = 24 }: RecipientAvatarProps) => {
  const color = STATUS_COLORS[status];

  return (
    <AvatarBadge
      avatar={size}
      kind="logo"
      color="teal"
      badge={<CheckCircleIcon weight="fill" />}
      isFlush
      hidden={status !== RecipientStatusType.COMPLETED}
    >
      <AccountAvatar
        name={recipient.name || recipient.email}
        size={size}
        // Gray, not their name's color, until they open it: color here says how far they've got.
        {...(color ? { variant: "light", color } : { variant: "default" })}
      />
    </AvatarBadge>
  );
};

const STATUS_COLORS: Record<RecipientStatusType, MantineColor | null> = {
  [RecipientStatusType.UNSIGNED]: null,
  [RecipientStatusType.OPENED]: "orange",
  [RecipientStatusType.WAITING]: "blue",
  [RecipientStatusType.COMPLETED]: "positive",
  [RecipientStatusType.REJECTED]: "red",
};
