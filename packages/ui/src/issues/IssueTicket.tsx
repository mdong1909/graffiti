import { TextInput, Textarea, Title, Stack, UnstyledButton } from "@mantine/core";
import { useState } from "react";
import type { ReactNode, ChangeEvent, KeyboardEvent } from "react";

import { ShortcutPress } from "../ShortcutPress.tsx";
import { EDIT_ISSUE } from "./shortcuts.ts";

import classes from "./IssueTicket.module.css";

type IssueFact = {
  label: string;
  value: ReactNode;
  /** Not a button, whose words start inside its padding. */
  isPlain?: boolean;
};

type IssueTicketProps = {
  /** Leave it out in a panel, which has it in its header. */
  title?: string;
  edit?:
    | {
        description: string;
        maxTitle: number;
        onSave: (
          changes: { title: string } | { description: string },
        ) => boolean | Promise<boolean>;
      }
    | undefined;
  /** Over the page, with the way back. */
  header?: ReactNode;
  /** Ones without a value are left out. */
  facts: ReadonlyArray<IssueFact>;
  /** Stays in reach at the bottom: the box for an update. */
  foot: ReactNode;
  children?: ReactNode;
};

/** One issue with its facts down the side, over the text where there's no room. */
export const IssueTicket = ({ title, edit, header, facts, foot, children }: IssueTicketProps) => (
  <article className={classes.root} aria-label={title}>
    {header}

    <div className={classes.scroll}>
      <div className={classes.ticket} data-untitled={title === undefined || undefined}>
        {title !== undefined && (
          <div className={classes.title}>
            {edit ? (
              <IssueField field="title" value={title} edit={edit} />
            ) : (
              <Title order={2} size="h2">
                {title}
              </Title>
            )}
          </div>
        )}

        <dl className={classes.facts}>
          {facts.map(
            ({ label, value, isPlain }) =>
              Boolean(value) && (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd data-plain={isPlain || undefined}>{value}</dd>
                </div>
              ),
          )}
        </dl>

        <Stack gap="lg" className={classes.main}>
          {edit && <IssueField field="description" value={edit.description} edit={edit} />}
          {children}
        </Stack>
      </div>
    </div>

    <div className={classes.foot}>{foot}</div>
  </article>
);

const IssueField = ({
  field,
  value,
  edit,
}: {
  field: "title" | "description";
  value: string;
  edit: NonNullable<IssueTicketProps["edit"]>;
}) => {
  const isTitle = field === "title";
  const [draft, setDraft] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const start = () => setDraft(value);

  if (draft === null) {
    if (isTitle) {
      return (
        <Title order={2} size="h2">
          <ShortcutPress shortcut={EDIT_ISSUE} position="bottom">
            <UnstyledButton
              className={classes.rename}
              aria-label={`Edit title: ${value}`}
              onClick={start}
            >
              {value}
            </UnstyledButton>
          </ShortcutPress>
        </Title>
      );
    }
    return (
      <UnstyledButton
        className={classes.description}
        data-empty={!value || undefined}
        aria-label={value ? "Edit description" : "Add description"}
        onClick={start}
      >
        {value || "Add description…"}
      </UnstyledButton>
    );
  }

  const save = async () => {
    const next = draft.trim();
    if (next === value || (isTitle && !next)) {
      setDraft(null);
      return;
    }
    setIsSaving(true);
    try {
      if (await edit.onSave(isTitle ? { title: next } : { description: next })) {
        setDraft(null);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const props = {
    value: draft,
    autoFocus: true,
    disabled: isSaving,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft(event.currentTarget.value),
    onBlur: () => {
      if (document.hasFocus() && !isSaving) {
        void save();
      }
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (event.nativeEvent.isComposing) {
        return;
      }
      if (event.key === "Escape") {
        event.stopPropagation();
        event.preventDefault();
        setDraft(null);
      }
      if (event.key === "Enter" && (isTitle || event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        event.currentTarget.blur();
      }
    },
  };
  return isTitle ? (
    <TextInput {...props} aria-label="Title" size="md" maxLength={edit.maxTitle} />
  ) : (
    <Textarea {...props} aria-label="Description" autosize minRows={2} maxLength={5000} />
  );
};
