import { splitMentions } from "@graffiti/shared/people/textMentions.ts";
import { Fragment } from "react";

import { InlineReference } from "../InlineReference.tsx";

type MentionedTextProps = {
  text: string;
  /** Everyone it could name. */
  people: ReadonlyArray<{ name: string }>;
};

/** Plain text with whoever it mentions on a tint: "Ask @Casey Example". */
export const MentionedText = ({ text, people }: MentionedTextProps) =>
  splitMentions(text, people).map((part, index) =>
    part.people.length > 0 ? (
      <InlineReference key={index} mention label={part.text.slice(1)} />
    ) : (
      <Fragment key={index}>{part.text}</Fragment>
    ),
  );
