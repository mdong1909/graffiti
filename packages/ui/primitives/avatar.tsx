import { Avatar as MantineAvatar, Text } from "@mantine/core";
import * as React from "react";

import { cn } from "../lib/utils";

import classes from "./avatar.module.css";

type AvatarImageProps = {
  src?: string;
  alt?: string;
};

type AvatarFallbackProps = {
  className?: string;
  children?: React.ReactNode;
};

/** The picture of an `Avatar`, which draws it; it renders nothing on its own. */
const AvatarImage = (_props: AvatarImageProps) => null;

/** What an `Avatar` shows while it has no picture, or its picture fails to load; it renders nothing on its own. */
const AvatarFallback = (_props: AvatarFallbackProps) => null;

// Radix's parts on Mantine's avatar, which takes the picture as `src` and the fallback as children and swaps one
// for the other itself, so the parts given as children are read for those.
type AvatarProps = React.HTMLAttributes<HTMLDivElement> & {
  size?: number;
};

const Avatar = React.forwardRef<HTMLDivElement, AvatarProps>(
  ({ className, children, size = 40, ...props }, ref) => {
    let image: AvatarImageProps | undefined;
    let fallback: AvatarFallbackProps | undefined;

    React.Children.forEach(children, (child) => {
      if (React.isValidElement<AvatarImageProps>(child) && child.type === AvatarImage) {
        image = child.props;
      }

      if (React.isValidElement<AvatarFallbackProps>(child) && child.type === AvatarFallback) {
        fallback = child.props;
      }
    });

    return (
      <MantineAvatar
        ref={ref}
        size={size}
        src={image?.src}
        alt={image?.alt}
        className={cn(classes.root, className)}
        classNames={{ placeholder: fallback?.className }}
        {...props}
      >
        {fallback?.children}
      </MantineAvatar>
    );
  },
);

Avatar.displayName = "Avatar";

type AvatarWithTextProps = {
  avatarClass?: string;
  avatarSrc?: string | null;
  avatarFallback: string;
  className?: string;
  primaryText: React.ReactNode;
  secondaryText?: React.ReactNode;
  rightSideComponent?: React.ReactNode;
  // Optional class to hide/show the text beside avatar
  textSectionClassName?: string;
};

const AvatarWithText = ({
  avatarClass,
  avatarSrc,
  avatarFallback,
  className,
  primaryText,
  secondaryText,
  rightSideComponent,
  textSectionClassName,
}: AvatarWithTextProps) => (
  <div className={cn(classes.withText, className)}>
    <Avatar className={cn(classes.ringed, avatarClass)}>
      {avatarSrc && <AvatarImage src={avatarSrc} />}
      <AvatarFallback>{avatarFallback}</AvatarFallback>
    </Avatar>

    <div className={cn(classes.text, textSectionClassName)}>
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

export { Avatar, AvatarFallback, AvatarImage, AvatarWithText };
