import { Button, Card, Fieldset, Group, Select, Stack, Textarea, TextInput } from "@mantine/core";
import { ClipboardTextIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { EmptyNote } from "../EmptyNote.tsx";
import { FormSection } from "../FormSection.tsx";

export type PastedDraft = {
  /** Null for a new issue. */
  issueId: string | null;
  /** A new issue's. */
  title: string;
  text: string;
};

type IssuePasteDialogProps = {
  /** The open issues, for a draft that belongs to another one. */
  issues: ReadonlyArray<{ id: string; number: number; title: string }>;
  maxPaste: number;
  maxTitle: number;
  maxText: number;
  error: string | null;
  /** Answers with what was drafted, or null when it didn't work. */
  onDraft: (text: string) => Promise<ReadonlyArray<PastedDraft> | null>;
  /** Answers with whether it's posted. */
  onPost: (draft: PastedDraft) => Promise<boolean>;
  onClose: () => void;
};

type OpenDraft = PastedDraft & { key: string };

/**
 * Turns an email or a chat into updates: pasted first, then each draft to correct and post, or leave out. Nothing is
 * posted by itself, and what was pasted stays when it couldn't be read.
 */
export const IssuePasteDialog = ({
  issues,
  maxPaste,
  maxTitle,
  maxText,
  error,
  onDraft,
  onPost,
  onClose,
}: IssuePasteDialogProps) => {
  const [pasted, setPasted] = useState("");
  const [drafts, setDrafts] = useState<ReadonlyArray<OpenDraft> | null>(null);
  const [isReading, setIsReading] = useState(false);
  // Those not posted or left out yet. A post can end after others were, or after the drafts were left altogether.
  const unfinished = useRef(new Set<string>());

  const read = async () => {
    setIsReading(true);

    const found = await onDraft(pasted);

    const opened = found && found.map((draft) => ({ ...draft, key: crypto.randomUUID() }));

    unfinished.current = new Set(opened?.map(({ key }) => key));
    setDrafts(opened);
    setIsReading(false);
  };

  /** The dialog closes with the last one. */
  const finish = (key: string) => {
    if (!unfinished.current.delete(key)) {
      return;
    }

    setDrafts((current) => current && current.filter((draft) => draft.key !== key));

    if (unfinished.current.size === 0) {
      onClose();
    }
  };

  const leave = () => {
    unfinished.current.clear();
    setDrafts(null);
  };

  const close = () => {
    leave();
    onClose();
  };

  if (drafts) {
    return (
      <Dialog
        opened
        onClose={close}
        icon={ClipboardTextIcon}
        title="Check the drafts"
        description="The AI can be wrong, or repeat something untrue. Nothing is posted until you press Post."
        size="md"
        error={error}
        footer={
          <>
            <Button variant="default" onClick={leave}>
              Back
            </Button>
            <Button variant="default" onClick={close}>
              Close
            </Button>
          </>
        }
      >
        {drafts.length > 0 ? (
          <FormSection>
            <Stack gap="md">
              {drafts.map((draft) => (
                <DraftCard
                  key={draft.key}
                  draft={draft}
                  issues={issues}
                  maxTitle={maxTitle}
                  maxText={maxText}
                  onChange={(changes) =>
                    setDrafts(
                      (current) =>
                        current &&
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
          <EmptyNote icon={ClipboardTextIcon}>Nothing in it is news about an issue</EmptyNote>
        )}
      </Dialog>
    );
  }

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={ClipboardTextIcon}
      title="Paste an email or chat"
      description="The AI drafts an update for each issue it’s about, for you to check."
      size="md"
      error={error}
      onSubmit={(event) => {
        event.preventDefault();
        void read();
      }}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={isReading} disabled={pasted.trim() === ""}>
            Draft updates
          </Button>
        </>
      }
    >
      <FormSection>
        <Textarea
          aria-label="Email or chat"
          placeholder="Paste it here"
          description="It’s sent to Cloudflare’s AI. Graffiti doesn’t keep it."
          inputWrapperOrder={["input", "description"]}
          autosize
          minRows={8}
          maxRows={16}
          maxLength={maxPaste}
          data-autofocus
          readOnly={isReading}
          value={pasted}
          onChange={(event) => setPasted(event.currentTarget.value)}
        />
      </FormSection>
    </Dialog>
  );
};

type DraftCardProps = Pick<IssuePasteDialogProps, "issues" | "maxTitle" | "maxText"> & {
  draft: PastedDraft;
  onChange: (changes: Partial<PastedDraft>) => void;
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
          <Group gap={6}>
            <Button
              size="xs"
              loading={isPosting}
              disabled={(isNew ? title : text).trim() === ""}
              onClick={() => void post()}
            >
              {isNew ? "Open issue" : "Post"}
            </Button>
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

const describe = (issues: IssuePasteDialogProps["issues"], issueId: string | null, title: string) =>
  issues.find(({ id }) => id === issueId)?.title ?? `New issue: ${title}`;
