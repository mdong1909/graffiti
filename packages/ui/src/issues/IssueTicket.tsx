import { useEditInPlace } from "@graffiti/client/hooks/use-edit-in-place.ts";
import type { ReferredIssue } from "@graffiti/shared/issues/issueReferences.ts";
import { TextInput, Title, Stack, UnstyledButton } from "@mantine/core";
import type { ReactNode } from "react";

import { EditableDescription } from "../editing/EditableDescription.tsx";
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
        /** The ones the description can name by number. */
        issues?: ReadonlyArray<ReferredIssue> | undefined;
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
              <IssueTitle value={title} edit={edit} />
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
          {edit && (
            <EditableDescription
              value={edit.description}
              maxLength={5000}
              issues={edit.issues}
              onSave={async (description) => await edit.onSave({ description })}
            />
          )}
          {children}
        </Stack>
      </div>
    </div>

    <div className={classes.foot}>{foot}</div>
  </article>
);

const IssueTitle = ({
  value,
  edit,
}: {
  value: string;
  edit: NonNullable<IssueTicketProps["edit"]>;
}) => {
  const { draft, setDraft, start, fieldProps } = useEditInPlace({
    value,
    isRequired: true,
    onSave: async (title) => await edit.onSave({ title }),
  });

  if (draft === null) {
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
    <TextInput
      {...fieldProps}
      aria-label="Title"
      size="md"
      maxLength={edit.maxTitle}
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
    />
  );
};
