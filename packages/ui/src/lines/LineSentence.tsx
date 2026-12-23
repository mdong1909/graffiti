import { lineSegments } from "@graffiti/shared/lines/lineSentence.ts";
import { Fragment } from "react";
import type { ReactNode } from "react";

/**
 * A line's sentence (`@graffiti/shared/lines/lineSentence.ts`) with who did it and what it was done to
 * dropped in where the translation puts them: a `PersonName` at `{actor}`, a reference or link
 * at `{target}`.
 */
export function LineSentence({
  sentence,
  actor,
  target,
}: {
  sentence: string;
  actor?: ReactNode;
  target?: ReactNode;
}) {
  return lineSegments(sentence).map((segment, index) => (
    // The segments never reorder, so their places are their keys.
    <Fragment key={index}>
      {"text" in segment ? segment.text : segment.slot === "actor" ? actor : target}
    </Fragment>
  ));
}
