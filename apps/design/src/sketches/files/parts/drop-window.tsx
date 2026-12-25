import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import { useWindowFileDrop } from "@graffiti/client/upload/useWindowFileDrop.ts";
import { DROP_ACCEPT } from "@graffiti/shared/files/file-types.ts";
import { CornerNotice } from "@graffiti/ui/CornerNotice";
import { UploadNotice } from "@graffiti/ui/UploadNotice";
import { Group, SegmentedControl, Stack, Text } from "@mantine/core";
import { FolderIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { ESTATE_CATEGORIES } from "./estate-categories";
import { ESTATE_FILES } from "./estate-files";
import { FilesView } from "./files-view";
import { sendNowhere } from "./send-nowhere";

import classes from "./drop-window.module.css";

export type Drop = {
  state: "over" | "refused";
  count: number;
};

type DropWindowProps = {
  /** Drawn over the whole window. */
  renderOver: (drop: Drop) => ReactNode;
};

/** The files in a small window, to show what a drag does to it. Nothing is uploaded. */
export const DropWindow = ({ renderOver }: DropWindowProps) => {
  const [preview, setPreview] = useState<Preview>("over");
  const uploads = useFileUploads({ send: sendNowhere });

  const drag = useWindowFileDrop({
    accept: DROP_ACCEPT,
    onFiles: (files) => {
      setPreview("none");
      void uploads.add(files);
    },
  });

  const drop = drag ?? (preview === "none" ? null : { state: preview, count: 2 });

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
              categories={ESTATE_CATEGORIES}
              picked={[]}
              onPickedChange={doNothing}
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

      {uploads.summary.stage !== "idle" && (
        <CornerNotice>
          <UploadNotice uploads={uploads} />
        </CornerNotice>
      )}
    </Stack>
  );
};

export const getDropLabel = ({ state, count }: Drop) => {
  if (state === "refused") {
    return "Only PDFs and photos can be uploaded here";
  }

  if (count === 0) {
    return "Drop to upload";
  }

  return count === 1 ? "Drop to upload 1 file" : `Drop to upload ${count} files`;
};

const doNothing = () => undefined;

const PREVIEWS: Array<{ value: Preview; label: string }> = [
  { value: "over", label: "Dragging files" },
  { value: "refused", label: "Wrong file" },
  { value: "none", label: "Nothing" },
];

type Preview = Drop["state"] | "none";
