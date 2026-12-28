import { SidePanel, SidePanelContent } from "@graffiti/ui/SidePanel";
import { Group, SegmentedControl, Stack } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";

import { FileActivity } from "./file-activity";
import { FileDetails } from "./file-details";
import { getFilePicturePath } from "./file-picture";
import { LockedBid } from "./locked-bid";
import { FilePdfReader, FilePhotoReader } from "./pdf-reader";
import type { BriefFileRow, FileRow } from "./views";

type PanelTab = "file" | "details";

type FilePanelProps = {
  file: BriefFileRow;
  /** The rest of it, or null until it's in. */
  details: FileRow | null;
  /** In place of the details until then. */
  waiting?: ReactNode;
  /** One of its dialogs is open, so a click or Esc there isn't meant for the panel. */
  isBehindDialog: boolean;
  /** In place of the plain PDF: one with the fields to sign. */
  pdf?: ReactNode;
  /** Beside the tabs: what to do about its signatures. */
  actions?: ReactNode;
  /** Under its details: who signs it. */
  signing?: ReactNode;
  tagEditor?: ReactNode;
  onEditCategories: () => void;
  onEditVendor: () => void;
  onEditDate: () => void;
  /** Leave one out at the end of the list. */
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
};

/** A file's PDF or photo, and its details, in the panel at the side. */
export const FilePanel = ({
  file,
  details,
  waiting,
  isBehindDialog,
  pdf,
  actions,
  signing,
  tagEditor,
  onEditCategories,
  onEditVendor,
  onEditDate,
  onPrevious,
  onNext,
  onClose,
}: FilePanelProps) => {
  const [tab, setTab] = useState<PanelTab>("file");

  return (
    <SidePanel
      title={file.name}
      description={file.vendor ?? `Added by ${file.addedBy ?? "someone"}`}
      stepsThrough="file"
      isBehindDialog={isBehindDialog}
      onPrevious={onPrevious}
      onNext={onNext}
      onClose={onClose}
    >
      <Group mx="md" mb="sm" gap="xs" justify="space-between">
        <SegmentedControl<PanelTab>
          size="xs"
          flex={actions ? undefined : 1}
          aria-label="What to show"
          data={[
            { value: "file", label: file.isPhoto ? "Photo" : "PDF" },
            { value: "details", label: "Details" },
          ]}
          value={tab}
          onChange={setTab}
        />
        {actions && <Group gap="xs">{actions}</Group>}
      </Group>
      {tab === "file" ? (
        file.lockedUntil !== null ? (
          <LockedBid until={file.lockedUntil} tenderId={file.tenderId} />
        ) : file.isPhoto ? (
          <FilePhotoReader key={file.pdfId} pdfId={file.pdfId} name={file.name} />
        ) : (
          (pdf ?? (
            <FilePdfReader
              hideDownload={file.envelopeStatus === "COMPLETED"}
              key={file.pdfId}
              pdfId={file.pdfId}
              picture={getFilePicturePath(file)}
            />
          ))
        )
      ) : (
        <SidePanelContent>
          {details ? (
            <Stack gap="xl">
              <FileDetails
                file={details}
                tagEditor={tagEditor}
                onEditCategories={onEditCategories}
                onEditVendor={onEditVendor}
                onEditDate={onEditDate}
              />
              {signing}
              <FileActivity activity={details.activity} />
            </Stack>
          ) : (
            waiting
          )}
        </SidePanelContent>
      )}
    </SidePanel>
  );
};
