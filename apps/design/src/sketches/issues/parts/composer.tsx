import { AttachmentChip } from "@graffiti/ui/AttachmentChip";
import { ActionIcon, FileButton, Group, Stack, Textarea } from "@mantine/core";
import { CameraIcon, PaperPlaneRightIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { getFileIcon } from "./file-rows";

import classes from "./issues.module.css";

type ComposerProps = {
  onSend: (text: string, files: ReadonlyArray<string>) => void;
};

/** An update in one line, with photos and PDFs, always in reach at the foot of an issue. */
export const Composer = ({ onSend }: ComposerProps) => {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<ReadonlyArray<string>>([]);
  const canSend = text.trim() !== "" || files.length > 0;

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
        <Textarea
          aria-label="Update"
          placeholder="What’s the latest?"
          autosize
          minRows={1}
          maxRows={6}
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
        />
      </Stack>
      <ActionIcon type="submit" size={36} aria-label="Post update" disabled={!canSend}>
        <PaperPlaneRightIcon size={18} />
      </ActionIcon>
    </form>
  );
};

export const ATTACHED_TYPES = "image/*,application/pdf";
