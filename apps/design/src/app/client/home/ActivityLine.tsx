import { LINE_ACTOR } from "@graffiti/shared/lines/lineSentence.ts";
import { CalendarDate } from "@graffiti/ui/CalendarDate";
import { InlineReference } from "@graffiti/ui/InlineReference";
import { LineSentence } from "@graffiti/ui/lines/LineSentence";
import { Mark } from "@graffiti/ui/Mark";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { TimePlace } from "@graffiti/ui/timePlace";
import { CaretDownIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { activityReactionTarget } from "../../shared/reactions.ts";
import { toolColorVars } from "../../tools/registry.ts";
import { EmojiText } from "../emoji/EmojiText.tsx";
import { PersonAvatar } from "../identity/PersonAvatar.tsx";
import { PersonName } from "../identity/PersonName.tsx";
import { ReactionRow } from "../reactions/ReactionRow.tsx";
import { ResultLink } from "../search/ResultLink.tsx";
import { burstWords, lookOf } from "./activity.ts";
import type { ActivityEvent } from "./activity.ts";

import classes from "./ActivityLine.module.css";

/**
 * One event on one line: who, what they did and to what (marked with where it happened, and
 * opening it when it has somewhere to go), how many more a folded burst holds, in words, then
 * reactions and when. Who, their photo and name, is one link to their profile, with their card
 * on hover. A line about a company emoji draws the emoji in its target. The header ticker,
 * Activity, You, Your team, profiles, team pages, /feed, and emoji history show events this way;
 * `own` leaves out who, for one person's own events ("Edited Example page"). With `expand`, the
 * words saying how many more a folded burst holds are the button that opens it.
 * `sentenceOnly` is for a row that has the event's mark and time already and lets its sentence wrap
 * (`SentenceRow`, in the audit log): the line without either, never cut short.
 */
export function ActivityLine({
  event,
  own = false,
  sentenceOnly = false,
  reactions = false,
  fold,
  expand,
}: {
  event: ActivityEvent;
  own?: boolean;
  sentenceOnly?: boolean;
  /** Reactions right after the text, for lists with room for them (not the ticker). */
  reactions?: boolean;
  /** After the text, like a badge. */
  fold?: ReactNode;
  /** Whether what a folded burst holds is showing, and how to open or fold it. */
  expand?: { open: boolean; onToggle: () => void } | undefined;
}) {
  const source = lookOf(event.source);
  const reactionTarget = reactions ? activityReactionTarget(event) : null;
  // What it was done to, marked with where it happened, like any reference in a sentence. An
  // emoji's own image marks a line about it, in place of the source's icon.
  const target =
    event.source === "emoji" ? (
      event.href ? (
        <ResultLink href={event.href} className={`${classes.target} ${classes.link}`}>
          <EmojiText text={event.target} />
        </ResultLink>
      ) : (
        <span className={classes.target}>
          <EmojiText text={event.target} />
        </span>
      )
    ) : (
      <InlineReference
        href={event.href}
        component={event.href ? ResultLink : undefined}
        mark={sentenceOnly ? undefined : <source.icon weight="bold" />}
        markColor="var(--tool-color)"
        label={event.target}
        title={source.label()}
        style={toolColorVars(source.color)}
      />
    );
  const burst = burstWords(event);
  // Only a line that folded something opens.
  const folds = expand && (event.folded?.length ?? 0) > 0 ? expand : null;
  // A list of one person's own lines shows each without them, where the line has that form.
  const text = own && event.own !== undefined ? event.own : event.sentence;
  // Who leads the line, photo and name as one link, when the sentence starts with them, as
  // English does. Elsewhere in a sentence, the photo still leads and the name sits in its place.
  const leads = !own && !event.bySource && text.startsWith(LINE_ACTOR);
  const who = event.avatar ?? { name: event.person, email: null, hasPhoto: false };
  const name =
    own || event.bySource ? (
      <strong>{event.person}</strong>
    ) : (
      <PersonName person={who} avatar={false} fw={700} c="inherit" />
    );
  const sentence = (
    <LineSentence
      sentence={leads ? text.slice(LINE_ACTOR.length).trimStart() : text}
      actor={name}
      target={target}
    />
  );
  return (
    <span
      className={`${classes.line} reactions-hover`}
      data-sentence-only={sentenceOnly || undefined}
    >
      {!own &&
        (event.bySource ? (
          !sentenceOnly && <Mark color={source.color} icon={source.icon} size="xs" />
        ) : leads ? (
          <PersonName person={who} avatar={false} className={classes.who} fw={700} c="inherit">
            <span className={classes.face}>
              <PersonAvatar person={who} size={20} />
            </span>
            <span className={classes.name}>{event.person}</span>
          </PersonName>
        ) : (
          <span className={classes.face}>
            <PersonAvatar person={who} size={20} />
          </span>
        ))}
      {folds ? (
        // The count stays whole while what it's about is cut short.
        <span className={`${classes.text} ${classes.folds}`}>
          <span className={classes.clip}>{sentence}</span>
          <MoreButton event={event} words={burst} {...folds} />
        </span>
      ) : (
        <span className={classes.text}>
          {sentence}
          {burst && ` ${burst}`}
        </span>
      )}
      {fold}
      {!sentenceOnly && typeof event.at === "number" && (
        <TimePlace value="column">
          {event.dayOnly ? <CalendarDate at={event.at} /> : <RelativeTime at={event.at} />}
        </TimePlace>
      )}
      {reactionTarget && (
        <span className={classes.reactions}>
          <ReactionRow target={reactionTarget} size="xs" addAt="float" />
        </span>
      )}
    </span>
  );
}

/**
 * A folded burst's "and 3 more", quiet in the line's meta color with a small caret, as the
 * button that opens it; just the caret on a line that already counts what it folds ("12 people
 * joined"). Its hit area covers the whole line (`ActivityRows` keeps the line's links above it),
 * and it says whose lines it opens to screen readers.
 */
function MoreButton({
  event,
  words,
  open,
  onToggle,
}: {
  event: ActivityEvent;
  words: string | null;
  open: boolean;
  onToggle: () => void;
}) {
  const verb = open ? "Hide" : "Show";
  const label = event.bySource
    ? `${verb} all ${event.person}`
    : `${verb} ${event.folded?.length ?? 0} more from ${event.person}`;
  return (
    <button
      type="button"
      className={classes.more}
      data-fold-toggle
      aria-expanded={open}
      aria-label={label}
      onClick={onToggle}
    >
      {words}
      <CaretDownIcon
        size={10}
        weight="bold"
        className={classes.caret}
        data-open={open || undefined}
      />
    </button>
  );
}
