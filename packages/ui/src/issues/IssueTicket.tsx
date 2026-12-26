import { Button, Group, TextInput, Textarea, Stack, Title, UnstyledButton } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";

import { LoadingButton } from "../LoadingButton.tsx";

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
        isEditing: boolean;
        setIsEditing: (active: boolean) => void;
        description: string;
        maxTitle: number;
        onSave: (changes: { title: string; description: string }) => boolean | Promise<boolean>;
      }
    | undefined;
  /** Over the page, with the way back. */
  header?: ReactNode;
  /** Ones without a value are left out. */
  facts: ReadonlyArray<IssueFact>;
  /** Stays in reach at the bottom: the box for an update. */
  foot: ReactNode;
  children: ReactNode;
};

/** One issue with its facts down the side, over the text where there's no room. */
export const IssueTicket = ({ title, edit, header, facts, foot, children }: IssueTicketProps) => (
  <article className={classes.root} aria-label={title}>
    {header}

    <div className={classes.scroll}>
      <div className={classes.ticket} data-untitled={title === undefined || undefined}>
        {title !== undefined && (
          <div className={classes.title}>
            {edit?.isEditing ? (
              <EditIssue initialTitle={title} edit={edit} />
            ) : (
              <Title order={2} size="h2">
                {edit ? (
                  <UnstyledButton
                    className={classes.rename}
                    aria-label={`Edit title: ${title}`}
                    onClick={() => edit.setIsEditing(true)}
                  >
                    {title}
                  </UnstyledButton>
                ) : (
                  title
                )}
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
          {children}
        </Stack>
      </div>
    </div>

    <div className={classes.foot}>{foot}</div>
  </article>
);

const EditIssue = ({
  initialTitle,
  edit,
}: {
  initialTitle: string;
  edit: NonNullable<IssueTicketProps["edit"]>;
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(edit.description);
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    if (isSaving || !title.trim()) {
      return;
    }
    setIsSaving(true);
    try {
      if (await edit.onSave({ title: title.trim(), description })) {
        edit.setIsEditing(false);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onKeyDown={(event) => {
        if (event.key === "Escape" && !isSaving) {
          event.stopPropagation();
          edit.setIsEditing(false);
        }
      }}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Stack gap="xs">
        <TextInput
          aria-label="Title"
          size="md"
          disabled={isSaving}
          required
          autoFocus
          maxLength={edit.maxTitle}
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
        />
        <Textarea
          label="Description"
          disabled={isSaving}
          autosize
          minRows={3}
          maxLength={5000}
          value={description}
          onChange={(event) => setDescription(event.currentTarget.value)}
        />
        <Group gap={6}>
          <LoadingButton
            type="submit"
            size="xs"
            loading={isSaving}
            loadingLabel="Saving…"
            disabled={title.trim() === ""}
          >
            Save
          </LoadingButton>
          <Button
            size="xs"
            variant="default"
            disabled={isSaving}
            onClick={() => edit.setIsEditing(false)}
          >
            Cancel
          </Button>
        </Group>
      </Stack>
    </form>
  );
};
