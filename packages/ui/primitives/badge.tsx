import type { MantineColor, MantineSize } from "@mantine/core";
import { Badge as MantineBadge } from "@mantine/core";
import type * as React from "react";

import { POSITIVE_COLOR } from "../gravity/base/color";

export type BadgeProps = React.HTMLAttributes<HTMLDivElement> & {
  variant?: "neutral" | "destructive" | "warning" | "default" | "secondary" | "orange" | null;
  size?: "small" | "default" | "large" | null;
  /** A 12px icon before the label. */
  leftSection?: React.ReactNode;
};

// Gravity's badge: a short sentence-case label in its tone's tint. graffiti's variants are tones.
const Badge = ({ variant, size, ...props }: BadgeProps) => (
  <MantineBadge
    role="status"
    color={COLORS[variant ?? "default"]}
    size={SIZES[size ?? "default"]}
    {...props}
  />
);

export { Badge };

const COLORS: Record<NonNullable<BadgeProps["variant"]>, MantineColor> = {
  default: POSITIVE_COLOR,
  neutral: "gray",
  destructive: "red",
  warning: "yellow",
  secondary: "blue",
  orange: "orange",
};

const SIZES: Record<NonNullable<BadgeProps["size"]>, MantineSize> = {
  small: "xs",
  default: "sm",
  large: "md",
};
