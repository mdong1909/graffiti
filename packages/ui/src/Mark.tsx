import { readableText } from "@graffiti/shared/theme/color.ts";
import type {
  AsksColor,
  BrandColor,
  PositiveColor,
  ToolColor,
} from "@graffiti/shared/theme/color.ts";
import { Indicator, ThemeIcon } from "@mantine/core";
import { IconContext } from "@phosphor-icons/react";
import type { Icon, IconProps } from "@phosphor-icons/react";
import type { CSSProperties, ReactNode } from "react";

import { PlaceholderShape, usePlaceholder } from "./loading/Placeholder.tsx";

/** The four sizes and the glyph each holds. */
const MARK_SIZES = {
  xs: { box: 20, glyph: 12, font: 9 },
  sm: { box: 28, glyph: 16, font: 12 },
  md: { box: 40, glyph: 22, font: 15 },
  lg: { box: 56, glyph: 30, font: 20 },
} as const;

export type MarkSize = keyof typeof MARK_SIZES;

/** A mark's tint: a tool color, gray, `positive`, `asks`, or the brand's. */
export type MarkColor = ToolColor | "gray" | PositiveColor | AsksColor | BrandColor;

/**
 * The icon each size draws, its own and any in its children that sets no weight or size of its
 * own: bold in the small marks, as the icons skill draws small marks, and duotone in the large
 * one, an error or empty page's state icon.
 */
const MARK_ICONS = {
  xs: { size: MARK_SIZES.xs.glyph, weight: "bold" },
  sm: { size: MARK_SIZES.sm.glyph, weight: "bold" },
  md: { size: MARK_SIZES.md.glyph, weight: "bold" },
  lg: { size: MARK_SIZES.lg.glyph, weight: "duotone" },
} satisfies Record<MarkSize, IconProps>;

/**
 * A colored squircle that says what something is: a tool, an integration, a source, a kind, a
 * severity. Mantine's `ThemeIcon` in the theme's flat tint, with the icon in the color's readable
 * shade, so it matches every other tinted chip. Four sizes: `xs` (20) inline and in lines, `sm`
 * (28) in rows and tiles, `md` (40) in cards, and `lg` (56) in a grid of tools or an empty page.
 * The corner is always the theme's squircle.
 *
 * Give it an `icon`, drawn at the size's glyph, or `children`: a short label ("P1") or a glyph
 * of your own. A label is words, so it takes the color's readable shade (`readableText`), as a
 * badge's words do: the icon shade falls under 4.5:1 on the tint for yellow in light mode. Icons are bold, and duotone at `lg`, unless a glyph sets its own weight. Make it
 * differ between rows so it says something; the same mark on every row is decoration. Inside a
 * `Placeholder`, a mark with neither (what it is isn't known yet) is a gray shape of its size.
 */
export function Mark({
  color,
  icon: MarkIcon,
  size = "sm",
  label,
  unread = false,
  style,
  children,
}: {
  /** A tool color, gray, `positive` for something going well, or `asks` for what needs the viewer. */
  color: MarkColor;
  icon?: Icon | undefined;
  size?: MarkSize | undefined;
  /** Read out in place of the mark; without it the mark is decorative. */
  label?: string | undefined;
  /** The bell's red dot on its corner: something from what it stands for is unread. */
  unread?: boolean | undefined;
  style?: CSSProperties | undefined;
  children?: ReactNode | undefined;
}) {
  const { box, font } = MARK_SIZES[size];
  // Gray's icon shade already reads as words, as a badge's does.
  const words = !MarkIcon && (typeof children === "string" || typeof children === "number");
  const placeholder = usePlaceholder();
  if (placeholder && !MarkIcon && children === undefined) {
    return <PlaceholderShape width={box} />;
  }
  const mark = (
    <ThemeIcon
      variant="light"
      color={color}
      size={box}
      radius="md"
      fw={700}
      {...(words && color !== "gray" && { c: readableText(color) })}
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
  return unread ? (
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
  ) : (
    mark
  );
}
