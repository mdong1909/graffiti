import { useWindowFileDrop } from "@graffiti/client/upload/useWindowFileDrop.ts";
import { ActionIcon, Group, SegmentedControl, Stack, Text } from "@mantine/core";
import { FolderIcon, SignatureIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { DocumentsTable } from "./documents-table";
import { OutlinedAction } from "./outlined-action";

import classes from "./drop-window.module.css";

export type Drop = {
  state: "over" | "refused" | "sending";
  count: number;
};

type DropWindowProps = {
  /** Drawn over the whole window. */
  renderOver: (drop: Drop) => ReactNode;
};

/** The eSignature page in a small window, to show what a drag does to it. Nothing is uploaded. */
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
          <SignatureIcon size={16} />
          eSignature
        </div>
        <div className={classes.columns}>
          <div className={classes.sidebar}>
            <span className={classes.place} data-active>
              <SignatureIcon size={16} />
              eSignature
            </span>
            <span className={classes.place}>
              <FolderIcon size={16} />
              Files
            </span>
          </div>
          <div className={classes.content}>
            <Group justify="flex-end" px={{ base: "md", sm: "xl" }} pt="md">
              <ActionIcon size={36} color="accent" variant="filled" aria-label="Upload Document">
                <UploadSimpleIcon size={18} />
              </ActionIcon>
            </Group>
            <DocumentsTable renderActions={(document) => <OutlinedAction document={document} />} />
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
    return "Only PDF files can be uploaded here";
  }

  if (count === 0) {
    return "Drop to upload";
  }

  return count === 1 ? "Drop to upload 1 PDF" : `Drop to upload ${count} PDFs as one document`;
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

const PREVIEWS: Array<{ value: Preview; label: string }> = [
  { value: "over", label: "Dragging PDFs" },
  { value: "refused", label: "Wrong file" },
  { value: "sending", label: "Uploading" },
  { value: "none", label: "Nothing" },
];

type Preview = Drop["state"] | "none";
