import { SidePanel, SidePanelContent } from "@graffiti/ui/SidePanel";
import { Group, SegmentedControl, Stack } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";

import { FileDetails } from "./file-details";
import { getFilePicturePath } from "./file-picture";
import { FilePdfReader } from "./pdf-reader";
import type { FileRow } from "./views";

type PanelTab = "pdf" | "details";

type FilePanelProps = {
  file: FileRow;
  /** One of its dialogs is open, so a click or Esc there isn't meant for the panel. */
  isBehindDialog: boolean;
  /** In place of the plain PDF: one with the fields to sign. */
  pdf?: ReactNode;
  /** Beside the tabs: what to do about its signatures. */
  actions?: ReactNode;
  /** Under its details: who signs it. */
  signing?: ReactNode;
  onEditCategories: () => void;
  onEnd: () => void;
  /** Leave one out at the end of the list. */
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
};

/** A file's PDF and details, in the panel at the side. */
export const FilePanel = ({
  file,
  isBehindDialog,
  pdf,
  actions,
  signing,
  onEditCategories,
  onEnd,
  onPrevious,
  onNext,
  onClose,
}: FilePanelProps) => {
  const [tab, setTab] = useState<PanelTab>("pdf");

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
            { value: "pdf", label: "PDF" },
            { value: "details", label: "Details" },
          ]}
          value={tab}
          onChange={setTab}
        />
        {actions && <Group gap="xs">{actions}</Group>}
      </Group>
      {tab === "pdf" ? (
        (pdf ?? (
          <FilePdfReader key={file.pdfId} pdfId={file.pdfId} picture={getFilePicturePath(file)} />
        ))
      ) : (
        <SidePanelContent>
          <Stack gap="xl">
            <FileDetails file={file} onEditCategories={onEditCategories} onEnd={onEnd} />
            {signing}
          </Stack>
        </SidePanelContent>
      )}
    </SidePanel>
  );
};
