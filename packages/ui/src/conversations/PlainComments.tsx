import type {
  CommentEditorProps,
  ConversationSlots,
} from "@graffiti/client/conversations/slots.ts";
import { CONVERSATION_LIMITS } from "@graffiti/shared/conversations/conversations.ts";
import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import { Text } from "@mantine/core";
import { createContext, use, useState } from "react";
import type { ComponentProps, KeyboardEvent } from "react";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { MentionedText } from "../people/MentionedText.tsx";
import { MentionTextarea } from "../people/MentionTextarea.tsx";
import type { TaggablePerson } from "../people/MentionTextarea.tsx";
import { RelativeTime } from "../RelativeTime.tsx";
import { TimePlace } from "../timePlace.ts";

import classes from "./PlainComments.module.css";

type CommentPeople = ReadonlyArray<
  TaggablePerson & {
    /** The reader, who is shown where they're tagged but isn't offered to themself. */
    isViewer?: boolean;
  }
>;

/** Everyone a plain comment can tag, which its editor offers after `@` and its text shows on a tint. */
export const CommentPeopleContext = createContext<CommentPeople>([]);

const LINE_HEIGHT = 22;

const PlainEditor = ({
  defaultValue,
  onChange,
  onSubmit,
  placeholder,
  minHeight,
  autoFocus,
}: CommentEditorProps) => {
  const people = use(CommentPeopleContext).filter(({ isViewer }) => !isViewer);
  const [text, setText] = useState(defaultValue);

  const send = (event: KeyboardEvent) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      onSubmit();
    }
  };

  return (
    <MentionTextarea
      ref={startAtEnd}
      aria-label={placeholder ?? "Your comment"}
      placeholder={placeholder}
      autosize
      minRows={Math.max(1, Math.floor(minHeight / LINE_HEIGHT))}
      maxRows={12}
      maxLength={CONVERSATION_LIMITS.length}
      // Only opened by pressing Reply or Edit.
      autoFocus={autoFocus}
      people={people}
      value={text}
      onChange={(value) => {
        setText(value);
        onChange(value);
      }}
      onKeyDown={send}
    />
  );
};

/** An edit, or a reply that starts with someone's name, goes on from what's there. */
const startAtEnd = (field: HTMLTextAreaElement | null) => {
  field?.setSelectionRange(field.value.length, field.value.length);
};

const PlainBody = ({ markdown }: { markdown: string }) => (
  <Text size="sm" className={classes.words}>
    <MentionedText text={markdown} people={use(CommentPeopleContext)} />
  </Text>
);

const PlainAvatar = ({ person, size }: ComponentProps<ConversationSlots["Avatar"]>) => (
  <AccountAvatar name={person.name} size={size} />
);

const PlainByline = ({
  person,
  at,
  anchor,
  verb,
  edited,
  children,
}: ComponentProps<ConversationSlots["Byline"]>) => (
  <div className={classes.byline}>
    <Text span size="sm" fw={600} truncate>
      {person.name}
    </Text>
    <span className={classes.meta}>
      <TimePlace value="conversation">
        <RelativeTime at={at} verb={verb} href={permalinkHref(anchor)} />
      </TimePlace>
      {edited && <span>(edited)</span>}
    </span>
    {children}
  </div>
);

/**
 * What a conversation is drawn with where comments are plain text: a text field that tags people from
 * `CommentPeopleContext`, their names, and initials for a face. An app spreads these into its slots.
 */
export const PLAIN_COMMENT_PARTS = {
  Editor: PlainEditor,
  Body: PlainBody,
  Avatar: PlainAvatar,
  Byline: PlainByline,
  mention: ({ name }) => `@${name} `,
} satisfies Omit<ConversationSlots, "actions" | "viewer">;
