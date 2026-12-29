import { useDictation } from "@graffiti/client/audio/useDictation.ts";
import { useWritingAboveKeyboard } from "@graffiti/client/useWritingAboveKeyboard.ts";
import { AttachmentChip } from "@graffiti/ui/AttachmentChip";
import { TakePhotoButton } from "@graffiti/ui/files/TakePhotoButton";
import { IssueAttachmentMenu } from "@graffiti/ui/issues/IssueLinkDialog";
import { SharedNote } from "@graffiti/ui/issues/SharedNote";
import { WRITE_ISSUE_UPDATE } from "@graffiti/ui/issues/shortcuts";
import { MentionTextarea } from "@graffiti/ui/people/MentionTextarea";
import { RecordingStrip } from "@graffiti/ui/RecordingStrip";
import { ShortcutHint } from "@graffiti/ui/ShortcutHint";
import { useShortcut, useShortcutProps } from "@graffiti/ui/shortcuts";
import { ActionIcon, Group, Stack, Text } from "@mantine/core";
import { CheckIcon, MicrophoneIcon, PaperPlaneRightIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";

import { recordMadeUp, writeMadeUp } from "../../../estate/made-up-microphone";
import { REFERRED } from "./estate-issues";
import { getFileIcon } from "./file-rows";
import { TAGGABLE } from "./owner-face";

import classes from "./issues.module.css";

type ComposerProps = {
  /** The vendors whose people see the issue. */
  sharedWith: ReadonlyArray<string>;
  onLink: () => void;
  onSend: (text: string, files: ReadonlyArray<string>) => void;
};

/** An update in one line, with photos and PDFs, always in reach at the foot of an issue. */
export const Composer = ({ sharedWith, onLink, onSend }: ComposerProps) => {
  const [text, setText] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const { isWriting, stopWriting, focusProps } = useWritingAboveKeyboard(form);
  const [files, setFiles] = useState<ReadonlyArray<string>>([]);
  const canSend = text.trim() !== "" || files.length > 0;

  const dictation = useDictation({
    write: async () => await writeMadeUp(HEARD),
    onWords: (words) => setText((current) => [current.trim(), words].filter(Boolean).join(" ")),
    maxSeconds: 120,
    record: recordMadeUp,
  });
  const isIdle = dictation.state === "idle";
  const addFiles = (added: ReadonlyArray<File>) =>
    setFiles([...files, ...added.map(({ name }) => name)]);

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

        if (!canSend || !isIdle) {
          return;
        }

        onSend(text.trim(), files);
        setText("");
        setFiles([]);

        if (isWriting) {
          stopWriting();
        }
      }}
    >
      <IssueAttachmentMenu onLink={onLink} disabled={!isIdle} onUpload={addFiles} />
      <TakePhotoButton disabled={!isIdle} onTake={(photo) => addFiles([photo])} />
      <Stack gap={6} className={classes.words}>
        {files.length > 0 && (
          <Group gap={6}>
            {files.map((name) => (
              <AttachmentChip
                key={name}
                icon={getFileIcon(name)}
                name={name}
                onRemove={() => setFiles(files.filter((each) => each !== name))}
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
            people={TAGGABLE}
            issues={REFERRED}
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
        <SharedNote names={sharedWith} />
      </Stack>
      <ActionIcon
        size={36}
        {...(isIdle && { variant: "subtle", color: "gray" })}
        aria-label={isIdle ? "Say it" : "Stop and write it down"}
        disabled={!isIdle && dictation.state !== "recording"}
        onClick={isIdle ? dictation.start : dictation.stop}
      >
        {isIdle ? <MicrophoneIcon size={18} /> : <CheckIcon size={18} />}
      </ActionIcon>
      {isIdle && (
        <ActionIcon type="submit" size={36} aria-label="Post update" disabled={!canSend}>
          <PaperPlaneRightIcon size={18} />
        </ActionIcon>
      )}
    </form>
  );
};

export const ATTACHED_TYPES = "image/*,application/pdf";

const HEARD =
  "The lift vendor came this morning and changed the door sensor on lift 2. They want to watch it for a week before we close this.";
