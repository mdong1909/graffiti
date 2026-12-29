import { cutTitle } from "@graffiti/shared/issues/issueChips.ts";
import { splitIssueReferences } from "@graffiti/shared/issues/issueReferences.ts";
import type { ReferredIssue } from "@graffiti/shared/issues/issueReferences.ts";
import { splitMentions } from "@graffiti/shared/people/textMentions.ts";
import { Fragment } from "react";

import { AppLink } from "../AppLink.tsx";
import { InlineReference } from "../InlineReference.tsx";

type MentionedTextProps = {
  text: string;
  /** Everyone it could name. */
  people: ReadonlyArray<{ name: string }>;
  /** The issues it could name by number. A number of any other stays plain. */
  issues?: ReadonlyArray<ReferredIssue> | undefined;
};

/** Plain text with whoever it mentions on a tint, and a chip that opens each issue it names: "Ask @Casey Example about #42". */
export const MentionedText = ({ text, people, issues = [] }: MentionedTextProps) =>
  splitMentions(text, people).map((part, index) =>
    part.people.length > 0 ? (
      <InlineReference key={index} mention label={part.text.slice(1)} />
    ) : (
      <LinkedText key={index} text={part.text} issues={issues} />
    ),
  );

const LinkedText = ({ text, issues }: { text: string; issues: ReadonlyArray<ReferredIssue> }) =>
  splitIssueReferences(text).map((part, index) => {
    const issue = issues.find(({ number }) => number === part.number);

    return issue ? (
      <InlineReference
        key={index}
        component={AppLink}
        href={issue.href}
        chip
        label={part.text}
        qualifier={cutTitle(issue.title)}
        title={issue.title}
      />
    ) : (
      <Fragment key={index}>{part.text}</Fragment>
    );
  });
