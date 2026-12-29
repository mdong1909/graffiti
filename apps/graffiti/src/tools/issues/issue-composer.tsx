import { useDictation } from "@graffiti/client/audio/useDictation.ts";
import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import { useWritingAboveKeyboard } from "@graffiti/client/useWritingAboveKeyboard.ts";
import { AttachmentChip } from "@graffiti/ui/AttachmentChip";
import { TakePhotoButton } from "@graffiti/ui/files/TakePhotoButton";
import { IssueAttachmentMenu } from "@graffiti/ui/issues/IssueLinkDialog";
import { SharedNote } from "@graffiti/ui/issues/SharedNote";
import { WRITE_ISSUE_UPDATE } from "@graffiti/ui/issues/shortcuts";
import { MentionTextarea } from "@graffiti/ui/people/MentionTextarea";
import type { TaggablePerson } from "@graffiti/ui/people/MentionTextarea";
import { RecordingStrip } from "@graffiti/ui/RecordingStrip";
import { ShortcutHint } from "@graffiti/ui/ShortcutHint";
import { useShortcut, useShortcutProps } from "@graffiti/ui/shortcuts";
import { ActionIcon, Group, Stack, Text } from "@mantine/core";
import {
  CheckIcon,
  FilePdfIcon,
  ImageIcon,
  MicrophoneIcon,
  PaperPlaneRightIcon,
} from "@phosphor-icons/react";
import { use, useRef, useState } from "react";

import { sendEstateFile } from "../files/send-estate-file";
import { ReferredIssuesContext } from "./referred-issues";
import { MAX_COMMENT, MAX_COMMENT_FILES, MAX_UPDATE_SECONDS } from "./schema";
import { sendRecording } from "./send-recording";

import classes from "./issues.module.css";

type IssueComposerProps = {
  /** Picks a file or tender the estate has already, for whoever may. */
  onLink?: (() => void) | undefined;
  /** Resolves to whether it worked. */
  onSend: (text: string, fileIds: Array<string>) => Promise<boolean>;
  /** Whoever `@` offers to tag. */
  people: ReadonlyArray<TaggablePerson>;
  /** The vendors whose people will read it. */
  sharedWith?: ReadonlyArray<string>;
  /** Whether the viewer is from one of them. */
  isForVendor?: boolean;
  /** Can say it, for the AI to write down. */
  canDictate?: boolean;
  /** Uploads one and gives its id. */
  sendFile?: typeof sendEstateFile;
  /** Turns a recording into words. */
  writeDown?: typeof sendRecording;
};

/** An update in one line, with photos and PDFs, always in reach at the foot of an issue. */
export const IssueComposer = ({
  onLink,
  onSend,
  people,
  sharedWith = [],
  isForVendor = false,
  canDictate = true,
  sendFile = sendEstateFile,
  writeDown = sendRecording,
}: IssueComposerProps) => {
  const [text, setText] = useState("");
  const issues = use(ReferredIssuesContext);
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const { isWriting, stopWriting, focusProps } = useWritingAboveKeyboard(form);
  const [isSending, setIsSending] = useState(false);
  const fileIds = useRef(new Map<File, string>());

  // They are in Files as soon as they're sent, and go on the issue with the update.
  const uploads = useFileUploads({
    send: async (file, context) => {
      fileIds.current.set(file, await sendFile(file, context));
    },
  });

  const dictation = useDictation({
    write: writeDown,
    // After what's typed, to correct before it's posted.
    onWords: (words) =>
      setText((current) => [current.trim(), words].filter(Boolean).join(" ").slice(0, MAX_COMMENT)),
    maxSeconds: MAX_UPDATE_SECONDS,
  });
  const isIdle = dictation.state === "idle";

  const { stage } = uploads.summary;
  const areFilesIn = stage === "idle" || stage === "sent";
  const canSend =
    areFilesIn && !isSending && isIdle && (text.trim() !== "" || uploads.list.length > 0);

  const addFiles = (files: Array<File>) =>
    void uploads.add(files.slice(0, MAX_COMMENT_FILES - uploads.list.length));

  const send = async () => {
    setIsSending(true);

    const ids = uploads.list.flatMap(({ file }) => fileIds.current.get(file) ?? []);

    if (await onSend(text.trim(), ids)) {
      setText("");
      uploads.clear();

      if (isWriting) {
        stopWriting();
      }
    }

    setIsSending(false);
  };

  useShortcut(WRITE_ISSUE_UPDATE, () => input.current?.focus());

  const shortcutProps = useShortcutProps(WRITE_ISSUE_UPDATE);

  return (
    <form
      ref={form}
      className={classes.composer}
      data-writing={isWriting || undefined}
      {...focusProps}
      onSubmit={(event) => {
        event.preventDefault();

        if (canSend) {
          void send();
        }
      }}
    >
      <IssueAttachmentMenu
        onLink={onLink}
        disabled={isSending || !isIdle}
        uploadDisabled={uploads.list.length >= MAX_COMMENT_FILES}
        onUpload={addFiles}
      />
      <TakePhotoButton
        disabled={isSending || !isIdle || uploads.list.length >= MAX_COMMENT_FILES}
        onTake={(photo) => addFiles([photo])}
      />
      <Stack gap={6} className={classes.words}>
        {uploads.list.length > 0 && (
          <Group gap={6}>
            {uploads.list.map((upload) => (
              <AttachmentChip
                key={upload.id}
                icon={upload.file.type === "application/pdf" ? FilePdfIcon : ImageIcon}
                name={upload.file.name}
                upload={upload}
                isPending
                onRemove={isSending ? undefined : () => uploads.remove(upload.id)}
                onRetry={() => uploads.retry(upload.id)}
              />
            ))}
          </Group>
        )}
        {isIdle ? (
          <MentionTextarea
            ref={input}
            {...shortcutProps}
            rightSection={text === "" && <ShortcutHint shortcut={WRITE_ISSUE_UPDATE} />}
            aria-label="Update"
            placeholder="What’s new? @ person, # issue"
            autosize
            minRows={isWriting ? 4 : 1}
            maxRows={isWriting ? 9 : 6}
            maxLength={MAX_COMMENT}
            readOnly={isSending}
            people={people}
            issues={issues}
            value={text}
            onChange={setText}
          />
        ) : (
          <>
            <Text size="xs" c="dimmed">
              It’s sent to Cloudflare’s AI. Graffiti doesn’t keep the recording.
            </Text>
            <RecordingStrip dictation={dictation} />
          </>
        )}
        <SharedNote names={sharedWith} isForVendor={isForVendor} />
      </Stack>
      {canDictate && (
        <ActionIcon
          size={36}
          {...(isIdle && { variant: "subtle", color: "gray" })}
          aria-label={isIdle ? "Say it" : "Stop and write it down"}
          disabled={isSending || (!isIdle && dictation.state !== "recording")}
          onClick={isIdle ? dictation.start : dictation.stop}
        >
          {isIdle ? <MicrophoneIcon size={18} /> : <CheckIcon size={18} />}
        </ActionIcon>
      )}
      {isIdle && (
        <ActionIcon
          type="submit"
          size={36}
          aria-label="Post update"
          loading={isSending}
          disabled={!canSend}
        >
          <PaperPlaneRightIcon size={18} />
        </ActionIcon>
      )}
    </form>
  );
};
