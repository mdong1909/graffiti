import { AttachmentChip } from "@graffiti/ui/AttachmentChip";
import { WRITE_ISSUE_UPDATE } from "@graffiti/ui/issues/shortcuts";
import { MentionTextarea } from "@graffiti/ui/people/MentionTextarea";
import { ShortcutHint } from "@graffiti/ui/ShortcutHint";
import { useShortcut, useShortcutProps } from "@graffiti/ui/shortcuts";
import { ActionIcon, FileButton, Group, Stack } from "@mantine/core";
import { CameraIcon, PaperPlaneRightIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";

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

  useShortcut(WRITE_ISSUE_UPDATE, () => input.current?.focus());

  const shortcutProps = useShortcutProps(WRITE_ISSUE_UPDATE);

  return (
    <form
      className={classes.composer}
      onSubmit={(event) => {
        event.preventDefault();

        if (!canSend) {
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
      </Stack>
      <ActionIcon type="submit" size={36} aria-label="Post update" disabled={!canSend}>
        <PaperPlaneRightIcon size={18} />
      </ActionIcon>
    </form>
  );
};

export const ATTACHED_TYPES = "image/*,application/pdf";
