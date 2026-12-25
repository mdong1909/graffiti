import { useWindowFileDrop } from "@graffiti/client/upload/useWindowFileDrop.ts";
import { Group, SegmentedControl, Stack, Text } from "@mantine/core";
import { FolderIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { ESTATE_FILES } from "./estate-files";
import { FilesView } from "./files-view";

import classes from "./drop-window.module.css";

export type Drop = {
  state: "over" | "refused" | "sending";
  count: number;
};

type DropWindowProps = {
  /** Drawn over the whole window. */
  renderOver: (drop: Drop) => ReactNode;
};

/** The files in a small window, to show what a drag does to it. Nothing is uploaded. */
export const DropWindow = ({ renderOver }: DropWindowProps) => {
  const [preview, setPreview] = useState<Preview>("over");
  const [sentCount, setSentCount] = useState(0);

  const drag = useWindowFileDrop({
    accept: "application/pdf",
    disabled: sentCount > 0,
    onFiles: (files) => setSentCount(files.length),
  });

  useEffect(() => {
    if (sentCount === 0) {
      return;
    }

    const timer = setTimeout(() => {
      setSentCount(0);
      setPreview("none");
    }, 2500);

    return () => clearTimeout(timer);
  }, [sentCount]);

  const drop = getDrop({ drag, sentCount, preview });

  return (
    <Stack gap="sm" p="md">
      <Group gap="sm">
        <SegmentedControl
          size="xs"
          aria-label="What to show"
          value={preview}
          onChange={setPreview}
          data={PREVIEWS}
        />
        <Text size="xs" c="dimmed">
          Or drag files from your computer onto this page.
        </Text>
      </Group>

      <div className={classes.window}>
        <div className={classes.header}>
          <FolderIcon size={16} />
          Files
        </div>
        <div className={classes.columns}>
          <div className={classes.sidebar}>
            <span className={classes.place} data-active>
              <FolderIcon size={16} />
              Files
            </span>
          </div>
          <div className={classes.content}>
            <FilesView
              place="files"
              files={ESTATE_FILES}
              searched=""
              hasTrash={false}
              onOpen={doNothing}
              onAction={doNothing}
              onUpload={doNothing}
              onOpenTrash={doNothing}
              onClearSearch={doNothing}
            />
          </div>
        </div>
        {drop && renderOver(drop)}
      </div>
    </Stack>
  );
};

export const getDropLabel = ({ state, count }: Drop) => {
  if (state === "sending") {
    return "Uploading";
  }

  if (state === "refused") {
    return "Only PDFs can be uploaded here";
  }

  if (count === 0) {
    return "Drop to upload";
  }

  return count === 1 ? "Drop to upload 1 file" : `Drop to upload ${count} files`;
};

const getDrop = ({
  drag,
  sentCount,
  preview,
}: {
  drag: Drop | null;
  sentCount: number;
  preview: Preview;
}): Drop | null => {
  if (sentCount > 0) {
    return { state: "sending", count: sentCount };
  }

  if (drag) {
    return drag;
  }

  return preview === "none" ? null : { state: preview, count: 2 };
};

const doNothing = () => undefined;

const PREVIEWS: Array<{ value: Preview; label: string }> = [
  { value: "over", label: "Dragging PDFs" },
  { value: "refused", label: "Wrong file" },
  { value: "sending", label: "Uploading" },
  { value: "none", label: "Nothing" },
];

type Preview = Drop["state"] | "none";
