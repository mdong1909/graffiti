import { Indicator, ThemeIcon } from "@mantine/core";
import { IconContext } from "@phosphor-icons/react";
import type { Icon, IconProps } from "@phosphor-icons/react";
import type { CSSProperties, ReactNode } from "react";

import { readableText } from "../gravity/base/color";
import type { PositiveColor, ToolColor } from "../gravity/base/color";

const MARK_SIZES = {
  xs: { box: 20, glyph: 12, font: 9 },
  sm: { box: 28, glyph: 16, font: 12 },
  md: { box: 40, glyph: 22, font: 15 },
  lg: { box: 56, glyph: 30, font: 20 },
} as const;

type MarkSize = keyof typeof MARK_SIZES;

export type MarkColor = ToolColor | "gray" | PositiveColor;

// Bold in the small marks and duotone in the large one, an empty or error page's state icon.
// A glyph in the children that sets its own weight or size keeps it.
const MARK_ICONS = {
  xs: { size: MARK_SIZES.xs.glyph, weight: "bold" },
  sm: { size: MARK_SIZES.sm.glyph, weight: "bold" },
  md: { size: MARK_SIZES.md.glyph, weight: "bold" },
  lg: { size: MARK_SIZES.lg.glyph, weight: "duotone" },
} satisfies Record<MarkSize, IconProps>;

type MarkProps = {
  color: MarkColor;
  icon?: Icon;
  size?: MarkSize;
  /** Read out in place of the mark; without it the mark is decorative. */
  label?: string;
  /** A red dot on its corner: something from what it stands for is unread. */
  unread?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
};

/**
 * Gravity's mark: a tinted squircle saying what something is (a kind, a state, a source).
 * `xs` (20) inline, `sm` (28) in rows, `md` (40) in cards, `lg` (56) on an empty or error page.
 * Give it an `icon`, or `children` for a short label ("P1") or a glyph of your own.
 */
export const Mark = ({
  color,
  icon: MarkIcon,
  size = "sm",
  label,
  unread = false,
  className,
  style,
  children,
}: MarkProps) => {
  const { box, font } = MARK_SIZES[size];

  // A label is words, so it takes the colour's readable shade: the icon shade falls under 4.5:1
  // on yellow's tint in light mode.
  const isWords = !MarkIcon && (typeof children === "string" || typeof children === "number");

  const mark = (
    <ThemeIcon
      variant="light"
      color={color}
      size={box}
      radius="md"
      fw={700}
      c={isWords && color !== "gray" ? readableText(color) : undefined}
      className={className}
      style={{ flex: "none", fontSize: font, fontVariantNumeric: "tabular-nums", ...style }}
      data-mark
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <IconContext.Provider value={MARK_ICONS[size]}>
        {MarkIcon ? <MarkIcon /> : children}
      </IconContext.Provider>
    </ThemeIcon>
  );

  if (!unread) {
    return mark;
  }

  return (
    <Indicator
      inline
      display="inline-flex"
      size={7}
      offset={1}
      color="red"
      zIndex={1}
      style={{ flex: "none" }}
    >
      {mark}
    </Indicator>
  );
};
