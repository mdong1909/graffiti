import { EXTERNAL_LINK, isExternalHref } from "@graffiti/shared/links.ts";
import { LockSimpleIcon } from "@phosphor-icons/react";
import type { ComponentPropsWithoutRef, ElementType, ReactNode, Ref } from "react";

import { InsideLink } from "./InsideLink.tsx";
import { useReferenceLength } from "./ReferenceLengthProvider.tsx";
import type { ReferenceLength } from "./ReferenceLengthProvider.tsx";

import classes from "./InlineReference.module.css";

/**
 * - `ready`: the record answered; its title, mark and qualifier show.
 * - `pending`: nothing to show yet (loading, not connected, or a service Graffiti can't read),
 *   so it's the text as written with the service's mark.
 * - `missing`: gone, or the reader can't open it; dimmed, with a lock.
 */
export type ReferenceState = "ready" | "pending" | "missing";

type Props = {
  /** Where it opens. Without one it's text, not a link. */
  href?: string | undefined;
  /**
   * @deprecated The href decides: an absolute `http(s)` URL opens in a new tab. This is ignored;
   * remove it.
   */
  external?: boolean | undefined;
  /** Draws the link, like the router's `Link` for pages in the app. A plain `a` by default. */
  component?: ElementType | undefined;
  /**
   * An icon (drawn at 1em in `markColor`) or a photo (`photo`). A lock when `missing`. A
   * `mention` draws `@` instead. Leave it out where the line already shows what kind of thing it
   * is, like a row of a team's services under the services icon.
   */
  mark?: ReactNode;
  /**
   * Someone mentioned in a message: `@` and their name on a blue tint, so a mention never
   * reads as a name the page draws, like the message's author above it.
   */
  mention?: boolean | undefined;
  /** In a tinted box that keeps to one line, for one that people put there to be opened. */
  chip?: boolean | undefined;
  /** The icon's color, like a state's. Dimmed unless `ready`. */
  markColor?: string | undefined;
  /** The mark is a photo, drawn a little larger than an icon. */
  photo?: boolean | undefined;
  /** The title once it's `ready`; the text as written before. */
  label: ReactNode;
  /** Dimmed after the title, telling it apart from others like it: `workerd#6123`. */
  qualifier?: ReactNode | undefined;
  /** The label when compact, like `workerd#6123` for a pull request. The title by default. */
  short?: ReactNode | undefined;
  /** Overrides the length set around it (`ReferenceLengthProvider`). */
  length?: ReferenceLength | undefined;
  state?: ReferenceState | undefined;
  ref?: Ref<HTMLElement> | undefined;
} & Omit<ComponentPropsWithoutRef<"a">, "children">;

/**
 * A reference to a person, a pull request, a page or anything else in the middle of a sentence:
 * a mark, a title and a dimmed qualifier, with no box and no underline, and a tint on hover.
 * Compact (in a tight place, or a repeat mention) it's the mark and `short`. A hover card wraps
 * it from outside (Mantine's `HoverCard.Target` passes its handlers through).
 */
export function InlineReference({
  href,
  external: _external,
  component,
  mark,
  markColor,
  photo = false,
  mention = false,
  chip = false,
  label,
  qualifier,
  short,
  length,
  state = "ready",
  ref,
  ...props
}: Props) {
  const around = useReferenceLength();
  const compact = (length ?? around) === "compact";
  const Element: ElementType = href ? (component ?? "a") : "span";
  const ready = state === "ready";
  return (
    <Element
      ref={ref}
      href={href}
      {...(href && isExternalHref(href) ? EXTERNAL_LINK : null)}
      {...props}
      className={[classes.reference, props.className].filter(Boolean).join(" ")}
      data-state={state}
      data-length={compact ? "compact" : undefined}
      data-reference=""
      data-mention={mention ? "" : undefined}
      data-chip={chip ? "" : undefined}
    >
      {mention ? (
        <span className={classes.at} aria-hidden>
          @
        </span>
      ) : (mark === undefined || mark === null) && state !== "missing" ? null : (
        <span
          className={classes.mark}
          data-photo={photo && ready ? "" : undefined}
          style={{ color: ready ? markColor : "var(--mantine-color-dimmed)" }}
          aria-hidden
        >
          {/* Decoration, never a link of its own: an avatar here stays a plain photo. */}
          <InsideLink>{state === "missing" ? <LockSimpleIcon weight="bold" /> : mark}</InsideLink>
        </span>
      )}
      <span className={classes.label}>{ready && compact ? (short ?? label) : label}</span>
      {ready && !compact && qualifier && <span className={classes.qualifier}>{qualifier}</span>}
    </Element>
  );
}
