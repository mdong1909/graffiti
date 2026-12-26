import { useDictation } from "@graffiti/client/audio/useDictation.ts";
import { AttachmentChip } from "@graffiti/ui/AttachmentChip";
import { WRITE_ISSUE_UPDATE } from "@graffiti/ui/issues/shortcuts";
import { MentionTextarea } from "@graffiti/ui/people/MentionTextarea";
import { RecordingStrip } from "@graffiti/ui/RecordingStrip";
import { ShortcutHint } from "@graffiti/ui/ShortcutHint";
import { useShortcut, useShortcutProps } from "@graffiti/ui/shortcuts";
import { ActionIcon, FileButton, Group, Stack, Text } from "@mantine/core";
import { CameraIcon, CheckIcon, MicrophoneIcon, PaperPlaneRightIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";

import { recordMadeUp, writeMadeUp } from "../../../estate/made-up-microphone";
import { getFileIcon } from "./file-rows";
import { TAGGABLE } from "./owner-face";

import classes from "./issues.module.css";

type ComposerProps = {
  onSend: (text: string, files: ReadonlyArray<string>) => void;
};

/** An update in one line, with photos and PDFs, always in reach at the foot of an issue. */
export const Composer = ({ onSend }: ComposerProps) => {
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const [files, setFiles] = useState<ReadonlyArray<string>>([]);
  const canSend = text.trim() !== "" || files.length > 0;

  const dictation = useDictation({
    write: async () => await writeMadeUp(HEARD),
    onWords: (words) => setText((current) => [current.trim(), words].filter(Boolean).join(" ")),
    maxSeconds: 120,
    record: recordMadeUp,
  });
  const isIdle = dictation.state === "idle";

  useShortcut(WRITE_ISSUE_UPDATE, () => input.current?.focus());

  const shortcutProps = useShortcutProps(WRITE_ISSUE_UPDATE);

  return (
    <form
      className={classes.composer}
      onSubmit={(event) => {
        event.preventDefault();

        if (!canSend || !isIdle) {
          return;
        }

        onSend(text.trim(), files);
        setText("");
        setFiles([]);
      }}
    >
      <FileButton
        multiple
        accept={ATTACHED_TYPES}
        onChange={(added) => setFiles([...files, ...added.map(({ name }) => name)])}
      >
        {(props) => (
          <ActionIcon
            {...props}
            size={36}
            variant="subtle"
            color="gray"
            aria-label="Add photos or PDFs"
            disabled={!isIdle}
          >
            <CameraIcon size={18} />
          </ActionIcon>
        )}
      </FileButton>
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
            placeholder="What’s the latest? @ to tag"
            autosize
            minRows={1}
            maxRows={6}
            people={TAGGABLE}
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
