import {
  Button,
  Card,
  Fieldset,
  Group,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { useRef, useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { EmptyNote } from "../EmptyNote.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { SharedNote } from "./SharedNote.tsx";

export type IssueUpdateDraft = {
  /** Null for a new issue. */
  issueId: string | null;
  /** A new issue's. */
  title: string;
  text: string;
};

export type IssueDraftsDialogProps = {
  icon: Icon;
  drafts: ReadonlyArray<IssueUpdateDraft>;
  /** What the drafts were made from, when that wasn't read before. */
  heard?: string;
  /** The open issues, for a draft that belongs to another one. */
  issues: ReadonlyArray<{
    id: string;
    number: number;
    title: string;
    /** The vendors whose people will read it. */
    sharedWith?: ReadonlyArray<string> | undefined;
  }>;
  maxTitle: number;
  maxText: number;
  error: string | null;
  /** Answers with whether it's posted. */
  onPost: (draft: IssueUpdateDraft) => Promise<boolean>;
  /** To what the drafts were made from. */
  onBack: () => void;
  onClose: () => void;
};

/** What the AI drafted, each to correct and post, or leave out. It closes with the last one. */
export const IssueDraftsDialog = ({
  icon,
  drafts,
  heard,
  issues,
  maxTitle,
  maxText,
  error,
  onPost,
  onBack,
  onClose,
}: IssueDraftsDialogProps) => {
  const [open, setOpen] = useState<ReadonlyArray<OpenDraft>>(() =>
    drafts.map((draft) => ({ ...draft, key: crypto.randomUUID() })),
  );
  // Those not posted or left out yet. A post can end after others were, or after the drafts were left altogether.
  const unfinished = useRef(new Set(open.map(({ key }) => key)));

  const finish = (key: string) => {
    if (!unfinished.current.delete(key)) {
      return;
    }

    setOpen((current) => current.filter((draft) => draft.key !== key));

    if (unfinished.current.size === 0) {
      onClose();
    }
  };

  const leave = (next: () => void) => {
    unfinished.current.clear();
    next();
  };

  return (
    <Dialog
      opened
      onClose={() => leave(onClose)}
      icon={icon}
      title="Check the drafts"
      description={
        heard === undefined
          ? "The AI can be wrong, or repeat something untrue. Nothing is posted until you press Post."
          : "The AI can mishear or be wrong. Nothing is posted until you press Post."
      }
      size="md"
      error={error}
      footer={
        <>
          <Button variant="default" onClick={() => leave(onBack)}>
            Back
          </Button>
          <Button variant="default" onClick={() => leave(onClose)}>
            Close
          </Button>
        </>
      }
    >
      {heard !== undefined && (
        <FormSection title="What it heard">
          <Text size="sm" c="dimmed">
            {heard}
          </Text>
        </FormSection>
      )}
      {drafts.length > 0 ? (
        <FormSection>
          <Stack gap="md">
            {open.map((draft) => (
              <DraftCard
                key={draft.key}
                draft={draft}
                issues={issues}
                maxTitle={maxTitle}
                maxText={maxText}
                onChange={(changes) =>
                  setOpen((current) =>
                    current.map((each) =>
                      each.key === draft.key ? { ...each, ...changes } : each,
                    ),
                  )
                }
                onPost={async () => {
                  if (await onPost(draft)) {
                    finish(draft.key);
                  }
                }}
                onLeaveOut={() => finish(draft.key)}
              />
            ))}
          </Stack>
        </FormSection>
      ) : (
        <EmptyNote icon={icon}>Nothing in it is news about an issue</EmptyNote>
      )}
    </Dialog>
  );
};

type OpenDraft = IssueUpdateDraft & { key: string };

type DraftCardProps = Pick<IssueDraftsDialogProps, "issues" | "maxTitle" | "maxText"> & {
  draft: IssueUpdateDraft;
  onChange: (changes: Partial<IssueUpdateDraft>) => void;
  onPost: () => Promise<void>;
  onLeaveOut: () => void;
};

const DraftCard = ({
  draft: { issueId, title, text },
  issues,
  maxTitle,
  maxText,
  onChange,
  onPost,
  onLeaveOut,
}: DraftCardProps) => {
  const [isPosting, setIsPosting] = useState(false);
  const isNew = issueId === null;

  const post = async () => {
    setIsPosting(true);
    await onPost();
    setIsPosting(false);
  };

  return (
    <Card withBorder role="group" aria-label={describe(issues, issueId, title)}>
      <Fieldset variant="unstyled" disabled={isPosting}>
        <Stack gap="sm">
          <Select
            label="Issue"
            searchable
            allowDeselect={false}
            data={[
              { value: NEW_ISSUE, label: "A new issue" },
              ...issues.map((issue) => ({
                value: issue.id,
                label: `#${issue.number} ${issue.title}`,
              })),
            ]}
            value={issueId ?? NEW_ISSUE}
            onChange={(value) => onChange({ issueId: value === NEW_ISSUE ? null : value })}
          />
          {isNew && (
            <TextInput
              label="Title"
              maxLength={maxTitle}
              value={title}
              onChange={(event) => onChange({ title: event.currentTarget.value })}
            />
          )}
          <Textarea
            label={isNew ? "Description" : "Update"}
            autosize
            minRows={2}
            maxLength={maxText}
            value={text}
            onChange={(event) => onChange({ text: event.currentTarget.value })}
          />
          <SharedNote names={issues.find(({ id }) => id === issueId)?.sharedWith ?? []} />
          <Group gap={6}>
            <LoadingButton
              size="xs"
              loading={isPosting}
              loadingLabel={isNew ? "Opening…" : "Posting…"}
              disabled={(isNew ? title : text).trim() === ""}
              onClick={() => void post()}
            >
              {isNew ? "Open issue" : "Post"}
            </LoadingButton>
            <Button size="xs" variant="default" onClick={onLeaveOut}>
              Leave out
            </Button>
          </Group>
        </Stack>
      </Fieldset>
    </Card>
  );
};

const NEW_ISSUE = "new";

const describe = (
  issues: IssueDraftsDialogProps["issues"],
  issueId: string | null,
  title: string,
) => issues.find(({ id }) => id === issueId)?.title ?? `New issue: ${title}`;
