import { Button, Textarea } from "@mantine/core";
import { ClipboardTextIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { IssueDraftsDialog } from "./IssueDraftsDialog.tsx";
import type { IssueDraftsDialogProps, IssueUpdateDraft } from "./IssueDraftsDialog.tsx";

type IssuePasteDialogProps = Pick<
  IssueDraftsDialogProps,
  "issues" | "maxTitle" | "maxText" | "error" | "onPost" | "onClose"
> & {
  maxPaste: number;
  /** Answers with what was drafted, or null when it didn't work. */
  onDraft: (text: string) => Promise<ReadonlyArray<IssueUpdateDraft> | null>;
};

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
  const [drafts, setDrafts] = useState<ReadonlyArray<IssueUpdateDraft> | null>(null);
  const [isReading, setIsReading] = useState(false);

  const read = async () => {
    setIsReading(true);
    setDrafts(await onDraft(pasted));
    setIsReading(false);
  };

  if (drafts) {
    return (
      <IssueDraftsDialog
        icon={ClipboardTextIcon}
        drafts={drafts}
        issues={issues}
        maxTitle={maxTitle}
        maxText={maxText}
        error={error}
        onPost={onPost}
        onBack={() => setDrafts(null)}
        onClose={onClose}
      />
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
          <LoadingButton
            type="submit"
            loading={isReading}
            loadingLabel="Drafting…"
            disabled={pasted.trim() === ""}
          >
            Draft updates
          </LoadingButton>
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
