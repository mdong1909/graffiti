import { InOverlapStackContext } from "@graffiti/client/overlapStackContext.ts";
import { usePhone } from "@graffiti/client/phone.ts";
import { flagHeight, overlapOf, shownInStack } from "@graffiti/shared/overlapStack.ts";
import type { OverlapStackKind } from "@graffiti/shared/overlapStack.ts";
import { UnstyledButton } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { fbs } from "fbtee";
import { useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import { useInsideLink } from "./InsideLink.tsx";
import { PhoneSheet } from "./PhoneSheet.tsx";
import { TipPopover } from "./TipPopover.tsx";

import classes from "./OverlapStack.module.css";

/** One thing in an `OverlapStack`. */
export interface OverlapStackItem {
  key: string;
  /** Who or what it is, beside its mark in the list "+N" opens. */
  name: string;
  /** What's drawn, `size` pixels square (a flag is as wide and less tall), with whatever state it has: a dot, a dashed edge. */
  mark: ReactNode;
  /** Its name in that list drawn another way, like a link to their page. */
  label?: ReactNode | undefined;
}

type StackVars = CSSProperties &
  Partial<Record<"--stack-size" | "--stack-height" | "--stack-overlap", string>>;

/**
 * A few things overlapping in a row, then "+N" for the rest: people, teams, services, flags. The
 * first is the most important and sits on top, and each after it tucks under the one before, with
 * a 2px gap that shows whatever the stack sits on. One alone is drawn as it is anywhere.
 *
 * "+N" opens a list of the ones left out, each with its mark and name: on hover, focus, or a
 * click, and as a sheet on a phone. With `aria-hidden`, or inside a link, it's only a count, since
 * what the stack sits in names everything.
 *
 * ```tsx
 * <OverlapStack
 *   size={20}
 *   max={4}
 *   items={people.map((person) => ({
 *     key: person.id,
 *     name: person.name,
 *     mark: <PersonAvatar person={person} size={20} />,
 *   }))}
 * />
 * ```
 */
export function OverlapStack({
  items,
  of = "people",
  size,
  max = 5,
  className,
  "aria-hidden": ariaHidden = false,
}: {
  /** Everything in it, most important first, the ones past `max` too. */
  items: ReadonlyArray<OverlapStackItem>;
  /**
   * What they are, which sets how far they overlap: a quarter of a face, only the edge of a
   * mark's tile, never its glyph, and an eighth of a flag (`flagStackItem`).
   */
  of?: OverlapStackKind | undefined;
  /** Each item's width in pixels. */
  size: number;
  /**
   * How many show before "+N", or `fit` for as many as there's room for, in a stack that takes
   * the space left in its row. One more than `max` is drawn, since "+1" would be as wide.
   */
  max?: number | "fit" | undefined;
  className?: string | undefined;
  /** For a stack that's only a hint, where a label, a list, or a tip around it names everything. */
  "aria-hidden"?: boolean | undefined;
}) {
  const { ref, width } = useElementSize<HTMLSpanElement>();
  const plain = useInsideLink() || ariaHidden;
  if (items.length === 0) {
    return null;
  }
  const overlap = overlapOf(of, size);
  const shown = shownInStack(items.length, max === "fit" ? { width, size, overlap } : max);
  const hidden = items.slice(shown);
  const style: StackVars = {
    "--stack-size": `${size}px`,
    "--stack-height": `${of === "flags" ? flagHeight(size) : size}px`,
    "--stack-overlap": `${overlap}px`,
  };
  return (
    <span
      ref={max === "fit" ? ref : undefined}
      className={[classes.stack, className].filter(Boolean).join(" ")}
      data-fit={max === "fit" || undefined}
      data-of={of}
      style={style}
      aria-hidden={ariaHidden || undefined}
    >
      {items.slice(0, shown).map((item, index) => (
        <span key={item.key} className={classes.slot} style={{ zIndex: shown - index }}>
          <InOverlapStackContext value>{item.mark}</InOverlapStackContext>
        </span>
      ))}
      {hidden.length > 0 && (
        <span className={classes.slot} style={{ zIndex: 0 }}>
          {plain ? (
            <span className={classes.more}>+{hidden.length}</span>
          ) : (
            <MoreInStack items={hidden} />
          )}
        </span>
      )}
    </span>
  );
}

/** "+N" as a button that opens the ones it stands for. */
function MoreInStack({ items }: { items: ReadonlyArray<OverlapStackItem> }) {
  const phone = usePhone() === true;
  const [opened, setOpened] = useState(false);
  const title = fbs(
    [fbs.param("count", items.length), " more"],
    "Title of the list of the people or things a row of overlapping marks left out, and the name of the +N that opens it: 5 more",
  );
  const list = (
    <ul className={classes.list} data-sheet={phone || undefined}>
      {items.map((item) => (
        <li key={item.key} className={classes.row}>
          {item.mark}
          <span className={classes.name}>{item.label ?? item.name}</span>
        </li>
      ))}
    </ul>
  );
  const more = (
    <UnstyledButton
      className={classes.more}
      aria-label={title}
      onClick={phone ? () => setOpened(true) : undefined}
    >
      +{items.length}
    </UnstyledButton>
  );
  return phone ? (
    <>
      {more}
      <PhoneSheet opened={opened} onClose={() => setOpened(false)} title={title}>
        {list}
      </PhoneSheet>
    </>
  ) : (
    <TipPopover variant="card" content={list}>
      {more}
    </TipPopover>
  );
}
