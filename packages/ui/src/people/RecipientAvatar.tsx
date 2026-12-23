import { RecipientStatusType } from "@graffiti/client/recipient-type.ts";
import type { MantineColor } from "@mantine/core";

import { AccountAvatar } from "../AccountAvatar.tsx";

export type RecipientAvatarProps = {
  /** Someone added by email alone has no name yet, so their email stands in for it. */
  recipient: { name: string; email: string };
  status: RecipientStatusType;
  /** Its width in pixels. */
  size?: number | undefined;
};

/**
 * Someone a document was sent to, tinted by how far they've got with it. The tint is the only
 * sign of their status, so say it in words nearby, as the documents list does on hover.
 */
export const RecipientAvatar = ({ recipient, status, size = 24 }: RecipientAvatarProps) => {
  const color = STATUS_COLORS[status];

  return (
    <AccountAvatar
      name={recipient.name || recipient.email}
      size={size}
      {...(color && { variant: "light", color })}
    />
  );
};

const STATUS_COLORS: Record<RecipientStatusType, MantineColor | null> = {
  [RecipientStatusType.UNSIGNED]: null,
  [RecipientStatusType.OPENED]: "orange",
  [RecipientStatusType.WAITING]: "blue",
  [RecipientStatusType.COMPLETED]: "green",
  [RecipientStatusType.REJECTED]: "red",
};
