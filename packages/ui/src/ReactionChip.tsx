import { isViewer, reactorNames, viewerFirst } from "@graffiti/shared/reactions.ts";
import type { ReactionGroup, Reactor } from "@graffiti/shared/reactions.ts";
import { Tooltip } from "@mantine/core";
import type { ReactNode } from "react";

import { AccountAvatar } from "./AccountAvatar.tsx";
import { OverlapStack } from "./OverlapStack.tsx";

import classes from "./Reactions.module.css";

/**
 * How an app draws what a reaction names. Each is optional: without them a chip shows the emoji's
 * character and people's initials, which is enough for an app with no photos or custom emoji.
 */
export type ReactionRenderers = {
  /** A reaction's emoji, `size` pixels square: a custom emoji's image, or the character. */
  renderEmoji?: ((emoji: string, size: number) => ReactNode) | undefined;
  /** A face on a chip, `size` pixels. Not a link: the chip is the button. */
  renderAvatar?: ((person: Reactor, size: number) => ReactNode) | undefined;
  /** One line of the tooltip: their avatar and `label`, which is "You" for the viewer. */
  renderPerson?: ((person: Reactor, label: string) => ReactNode) | undefined;
};

/**
 * `quiet` has nothing around it at rest, and shows up to three people's faces. `pill` is filled and always shows the
 * count, as in Slack, for a row that people press rather than read.
 */
export type ReactionVariant = "quiet" | "pill";

/** How many people the tooltip names before "and N others". */
const LISTED = 8;

/** Up to this many people show as faces on the chip; past it, the count. */
const MAX_FACES = 3;

/**
 * One emoji and who used it: one person's face, a small stack for two or three, or the count past
 * that. Quiet at rest, shaded on hover and focus, and tinted in the page's accent when the viewer
 * is among them. Clicking adds the viewer's reaction or takes it back; hovering lists who reacted.
 */
export function ReactionChip({
  group,
  viewer,
  size,
  variant = "quiet",
  onToggle,
  renderEmoji = defaultEmoji,
  renderAvatar = defaultAvatar,
  renderPerson = defaultPerson,
}: {
  group: ReactionGroup;
  /** The viewer's username, or `null` when nobody is signed in. */
  viewer: string | null;
  size: "xs" | "sm";
  variant?: ReactionVariant | undefined;
  onToggle: () => void;
} & ReactionRenderers) {
  const people = viewerFirst(group.people, viewer);
  const face = size === "xs" ? 16 : 18;
  const faces = variant === "quiet" && people.length <= MAX_FACES ? people : null;
  const who = `${reactorNames(group.people, viewer)} reacted with ${group.emoji}`;
  const listed = people.slice(0, LISTED);
  return (
    <Tooltip
      label={
        <div className={classes.who}>
          {listed.map((person) => (
            <span key={person.username} className={classes.whoRow}>
              {renderPerson(person, isViewer(person, viewer) ? "You" : person.name)}
            </span>
          ))}
          {people.length > listed.length && <span>and {people.length - listed.length} others</span>}
          <span className={classes.tipHint}>
            {group.mine ? "Click to remove yours" : "Click to add yours"}
          </span>
        </div>
      }
      openDelay={300}
      withArrow
    >
      <button
        type="button"
        className={classes.chip}
        data-size={size}
        data-variant={variant}
        data-mine={group.mine || undefined}
        aria-pressed={group.mine}
        aria-label={`${who}. ${group.mine ? "Remove your reaction" : "Add your reaction"}`}
        onClick={onToggle}
      >
        {renderEmoji(group.emoji, size === "xs" ? 14 : 16)}
        {faces ? (
          <OverlapStack
            size={face}
            items={faces.map((person) => ({
              key: person.username,
              name: person.name,
              mark: renderAvatar(person, face),
            }))}
            aria-hidden
          />
        ) : (
          <span className={classes.count}>{group.count}</span>
        )}
      </button>
    </Tooltip>
  );
}

function defaultEmoji(emoji: string, size: number): ReactNode {
  return (
    <span className={classes.glyph} style={{ fontSize: size - 2 }} role="img" aria-label={emoji}>
      {emoji}
    </span>
  );
}

function defaultAvatar(person: Reactor, size: number): ReactNode {
  return <AccountAvatar name={person.name} size={size} variant="filled" />;
}

function defaultPerson(person: Reactor, label: string): ReactNode {
  return (
    <>
      <AccountAvatar name={person.name} size={18} variant="filled" />
      {label}
    </>
  );
}
