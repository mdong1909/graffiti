import { Avatar, Text } from "@mantine/core";
import { clsx } from "clsx";
import type { ReactNode } from "react";

import classes from "./avatar-with-text.module.css";

type AvatarWithTextProps = {
  avatarClass?: string;
  avatarSrc?: string | null;
  avatarFallback: string;
  className?: string;
  primaryText: ReactNode;
  secondaryText?: ReactNode;
  rightSideComponent?: ReactNode;
  /** On the text beside the avatar, to hide it where there's no room. */
  textSectionClassName?: string;
};

/** Someone or something with a picture: its avatar, then a name over a line about it. */
export const AvatarWithText = ({
  avatarClass,
  avatarSrc,
  avatarFallback,
  className,
  primaryText,
  secondaryText,
  rightSideComponent,
  textSectionClassName,
}: AvatarWithTextProps) => (
  <div className={clsx(classes.root, className)}>
    <Avatar size={40} src={avatarSrc} className={clsx(classes.avatar, avatarClass)}>
      {avatarFallback}
    </Avatar>

    <div className={clsx(classes.text, textSectionClassName)}>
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
