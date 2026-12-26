import type { StartRecording } from "@graffiti/client/audio/recordMicrophone.ts";
import { useDictation } from "@graffiti/client/audio/useDictation.ts";
import { Button, Stack, Text, Textarea } from "@mantine/core";
import { MicrophoneIcon } from "@phosphor-icons/react";
import { useEffect, useEffectEvent, useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { RecordingStrip } from "../RecordingStrip.tsx";
import { IssueDraftsDialog } from "./IssueDraftsDialog.tsx";
import type { IssueDraftsDialogProps, IssueUpdateDraft } from "./IssueDraftsDialog.tsx";

type IssueSpeakDialogProps = Pick<
  IssueDraftsDialogProps,
  "issues" | "maxTitle" | "maxText" | "error" | "onPost" | "onClose"
> & {
  maxSeconds: number;
  /** Turns the recording into words. An error's message is shown, with a way to try again. */
  onWrite: (recording: File, signal: AbortSignal) => Promise<string>;
  /** Answers with what was drafted, or null when it didn't work. */
  onDraft: (text: string) => Promise<ReadonlyArray<IssueUpdateDraft> | null>;
  /** The microphone, unless a test or a demo has its own. */
  record?: StartRecording;
};

/**
 * Turns what someone says on their round of the estate into updates. It records as it opens, and stopping goes on to
 * the drafts, with what it heard over them. Those words stay to correct when no drafts came.
 */
export const IssueSpeakDialog = ({
  issues,
  maxSeconds,
  maxTitle,
  maxText,
  error,
  onWrite,
  onDraft,
  onPost,
  onClose,
  record,
}: IssueSpeakDialogProps) => {
  const [heard, setHeard] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ReadonlyArray<IssueUpdateDraft> | null>(null);
  const [isDrafting, setIsDrafting] = useState(false);

  const draft = async (words: string) => {
    setHeard(words);
    setIsDrafting(true);
    setDrafts(await onDraft(words));
    setIsDrafting(false);
  };

  const dictation = useDictation({
    write: onWrite,
    onWords: (words) => void draft(words),
    maxSeconds,
    record,
  });

  const onOpen = useEffectEvent(dictation.start);

  useEffect(() => onOpen(), []);

  if (heard !== null && drafts) {
    return (
      <IssueDraftsDialog
        icon={MicrophoneIcon}
        drafts={drafts}
        heard={heard}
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

  if (heard !== null) {
    return (
      <Dialog
        opened
        onClose={onClose}
        icon={MicrophoneIcon}
        title="What it heard"
        description="The AI drafts an update for each issue it’s about, for you to check."
        size="md"
        error={error}
        onSubmit={(event) => {
          event.preventDefault();
          void draft(heard);
        }}
        footer={
          <>
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <LoadingButton
              type="submit"
              loading={isDrafting}
              loadingLabel="Drafting…"
              disabled={heard.trim() === ""}
            >
              Draft updates
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          <Textarea
            aria-label="What it heard"
            autosize
            minRows={4}
            maxRows={16}
            readOnly={isDrafting}
            value={heard}
            onChange={(event) => setHeard(event.currentTarget.value)}
          />
        </FormSection>
      </Dialog>
    );
  }

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={MicrophoneIcon}
      title="Say what’s new"
      description="For each issue, say what happened and what’s next. The AI drafts an update for each."
      size="md"
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            loading={dictation.state === "writing"}
            loadingLabel="Transcribing…"
            disabled={dictation.state !== "recording"}
            onClick={dictation.stop}
          >
            Draft updates
          </LoadingButton>
        </>
      }
    >
      <FormSection>
        <Stack gap="xs">
          <RecordingStrip isLarge dictation={dictation} />
          <Text size="xs" c="dimmed">
            It’s sent to Cloudflare’s AI. Graffiti doesn’t keep the recording.
          </Text>
        </Stack>
      </FormSection>
    </Dialog>
  );
};
