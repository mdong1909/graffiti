import type { BadgeTone } from "@graffiti/shared/badgeTone.ts";
import { ASKS_COLOR, POSITIVE_COLOR, tintText } from "@graffiti/shared/theme/color.ts";
import { Badge as MantineBadge, Text } from "@mantine/core";
import type { MantineColor } from "@mantine/core";
import { InfoIcon } from "@phosphor-icons/react";
import { useId } from "react";
import type { CSSProperties, ReactNode } from "react";

import { useInsideLink } from "./InsideLink.tsx";
import { usePlaceholder } from "./loading/Placeholder.tsx";
import { TipPopover } from "./TipPopover.tsx";

export type { BadgeTone } from "@graffiti/shared/badgeTone.ts";

const TONE_COLOR: Record<BadgeTone, MantineColor> = {
  neutral: "gray",
  asks: ASKS_COLOR,
  info: "blue",
  positive: POSITIVE_COLOR,
  warning: "orange",
  danger: "red",
};

/**
 * A tone's color, for something drawn beside badges of the same tone: a bar's sections, a dot.
 * Never pick a state's color by hand; give it a tone.
 */
export function toneColor(tone: BadgeTone): MantineColor {
  return TONE_COLOR[tone];
}

/** More about a badge than its word, in a popover. */
export interface BadgeDetails {
  /** What it opens, for screen readers: "Why Tickets is in alpha". */
  label: string;
  /** A heading over the content: "Tickets is in alpha". */
  title?: ReactNode | undefined;
  content: ReactNode;
}

/**
 * A short label beside a name or title: "Soon", "Admin", "Public", "3 new". Mantine's `Badge`
 * with a fixed set of tones instead of free colors; the theme gives it sentence case, a
 * squircle corner, no letter-spacing and the shared tint, so it reads as part of the line
 * rather than shouting over it. Write the words as they should read; there is no uppercase
 * option.
 *
 * A badge that explains itself looks like it: one with a `tip` or `details` ends in an info icon
 * and takes focus, and opens as every info icon does (`TipPopover`): on hover, keyboard focus,
 * and tap, and pinned by a click until Esc or a click outside. `tip` is a sentence or two drawn
 * as a tooltip, for a word that needs explaining ("Careful"); `details` is more, like a list, in
 * a popover. Either can sit inside a link without following it. Never explain a badge with
 * nothing on it saying so.
 *
 * Inside a `Placeholder`, a badge whose `children` are `undefined` (not known yet) is a gray
 * badge of its size.
 */
export function Badge({
  tone = "neutral",
  variant = "soft",
  size = "sm",
  icon,
  tip,
  details,
  className,
  style,
  "data-testid": testId,
  children,
}: {
  tone?: BadgeTone | undefined;
  /** `soft` fills it with a tint; `outline` draws only its edge, for something quieter. */
  variant?: "soft" | "outline" | undefined;
  /** `xs` sits inside a dense row; `sm` beside a heading or a name. */
  size?: "xs" | "sm" | undefined;
  /** A Phosphor icon before the words, at the badge's size. */
  icon?: ReactNode | undefined;
  /** What the badge means, a sentence or two, in a tooltip. */
  tip?: ReactNode | undefined;
  /** More than a tooltip holds, in a popover. */
  details?: BadgeDetails | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  "data-testid"?: string | undefined;
  children: ReactNode;
}) {
  const tipId = useId();
  const placeholder = usePlaceholder();
  // HTML allows no button inside a link or another button, so there it's drawn as something else.
  const trigger = useInsideLink()
    ? ({ component: "span", role: "button", tabIndex: 0 } as const)
    : ({ component: "button", type: "button" } as const);
  if (placeholder && children === undefined) {
    return (
      <MantineBadge
        color="gray"
        variant="light"
        size={size}
        w={size === "xs" ? 40 : 52}
        className={className}
        style={{ ...style, background: "var(--graffiti-color-bone)" }}
        aria-hidden
      />
    );
  }
  const interactive = Boolean(tip ?? details);
  const props = {
    color: TONE_COLOR[tone],
    variant: variant === "soft" ? "light" : "outline",
    size,
    // On a light page its words are ordinary text, so the icon alone carries the color.
    leftSection:
      icon && tone === "asks" ? (
        <span style={{ display: "contents", color: tintText(ASKS_COLOR) }}>{icon}</span>
      ) : (
        icon
      ),
    rightSection: interactive ? (
      <InfoIcon size={size === "xs" ? 11 : 13} weight="bold" aria-hidden />
    ) : undefined,
    className,
    style,
    "data-interactive": interactive || undefined,
    "data-testid": testId,
  } as const;

  if (details) {
    return (
      <TipPopover
        variant="card"
        content={
          <>
            {details.title && (
              <Text size="sm" fw={600} mb={6}>
                {details.title}
              </Text>
            )}
            {details.content}
          </>
        }
      >
        <MantineBadge {...props} {...trigger} aria-label={details.label}>
          {children}
        </MantineBadge>
      </TipPopover>
    );
  }
  if (tip) {
    return (
      <>
        <TipPopover content={tip}>
          <MantineBadge {...props} {...trigger} aria-describedby={tipId}>
            {children}
          </MantineBadge>
        </TipPopover>
        {/* Hidden but still read as the description; a link in it isn't a second tab stop. */}
        <span id={tipId} hidden>
          {tip}
        </span>
      </>
    );
  }
  return <MantineBadge {...props}>{children}</MantineBadge>;
}
