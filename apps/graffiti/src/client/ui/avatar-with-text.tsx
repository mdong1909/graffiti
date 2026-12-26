import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { Text } from "@mantine/core";
import { clsx } from "clsx";
import type { ReactNode } from "react";

import classes from "./avatar-with-text.module.css";

type AvatarWithTextProps = {
  avatarClass?: string;
  avatarSrc?: string | null;
  /** Whose picture it is: their initials and color without one. */
  avatarName: string;
  className?: string;
  primaryText: ReactNode;
  secondaryText?: ReactNode;
  rightSideComponent?: ReactNode;
};

/** Someone or something with a picture: its avatar, then a name over a line about it. */
export const AvatarWithText = ({
  avatarClass,
  avatarSrc,
  avatarName,
  className,
  primaryText,
  secondaryText,
  rightSideComponent,
}: AvatarWithTextProps) => (
  <div className={clsx(classes.root, className)}>
    <AccountAvatar
      name={avatarName}
      size={40}
      src={avatarSrc}
      className={clsx(classes.avatar, avatarClass)}
    />

    <div className={classes.text}>
      <Text span size="sm" truncate>
        {primaryText}
      </Text>
      {secondaryText && (
        <Text span size="xs" c="dimmed" truncate>
          {secondaryText}
        </Text>
      )}
    </div>

    {rightSideComponent}
  </div>
);
