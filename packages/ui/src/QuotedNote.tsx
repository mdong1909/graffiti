import { QuotesIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { inlineQuote, notedWords } from "./quotedWords.ts";
import { RedactedText } from "./RedactedSecret.tsx";
import { RelativeTime } from "./RelativeTime.tsx";

import classes from "./QuotedNote.module.css";

/**
 * What a person wrote about something they did, in their own words: why they hid a tool, changed a
 * setting, or edited a profile. A quote mark beside it says it's theirs and not the app's, so
 * the words are drawn as they were typed, line breaks included, and never cut short.
 *
 * Say who and when in the line above when there is one; `by` and `at` are for a note that stands
 * alone. `inline` puts it in a sentence or a row's facts instead, in quote marks. It ends what it's
 * in, with no period after it: `Paused by Ada 3 hours ago. “The blog is moving hosts”`.
 *
 * For a person's note only. An agent's reason is plain text in its request, a comment is a
 * `CommentCard`, and a quote inside Markdown is Markdown's.
 */
export function QuotedNote({
  children,
  by,
  at,
  size = "sm",
  inline = false,
}: {
  /** The note as they wrote it. Quote marks they typed around all of it are left out. */
  children: string;
  /** Who wrote it, as the app draws a person: a `PersonName`. */
  by?: ReactNode | undefined;
  /** When, in ms since the epoch. */
  at?: number | undefined;
  /** `xs` under a row's small lines. */
  size?: "xs" | "sm" | undefined;
  inline?: boolean | undefined;
}) {
  if (inline) {
    return (
      <q className={classes.inline}>
        <RedactedText text={inlineQuote(children)} />
      </q>
    );
  }
  return (
    <figure className={classes.note} data-size={size}>
      <span className={classes.mark}>
        <QuotesIcon size={size === "xs" ? 12 : 14} weight="fill" aria-hidden />
      </span>
      <div className={classes.said}>
        <blockquote className={classes.words}>
          <RedactedText text={notedWords(children)} />
        </blockquote>
        {(by !== undefined || at !== undefined) && (
          <figcaption className={classes.who}>
            {by}
            {at !== undefined && <RelativeTime at={at} verb="Written" focusable />}
          </figcaption>
        )}
      </div>
    </figure>
  );
}
