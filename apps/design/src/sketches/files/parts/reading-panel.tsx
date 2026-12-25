import { SidePanel, SidePanelContent } from "@graffiti/ui/SidePanel";
import { Group, SegmentedControl } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";

import type { EstateFile } from "./estate-files";
import { PdfReader } from "./pdf-reader";

type ReadingPanelProps = {
  file: EstateFile;
  /** One of its dialogs is open, so a click or Esc there isn't meant for the panel. */
  isBehindDialog: boolean;
  details: ReactNode;
  /** Beside the tabs: what to do with the file. */
  actions?: ReactNode;
  /** Leave one out at the end of the list. */
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
};

/** A file's PDF at the side, or over the whole window. A click outside closes it, except on another file. */
export const ReadingPanel = ({
  file,
  isBehindDialog,
  details,
  actions,
  onPrevious,
  onNext,
  onClose,
}: ReadingPanelProps) => {
  const [tab, setTab] = useState<"pdf" | "details">("pdf");

  return (
    <SidePanel
      title={file.name}
      description={file.vendor ?? `Added by ${file.addedBy}`}
      stepsThrough="file"
      isBehindDialog={isBehindDialog}
      onPrevious={onPrevious}
      onNext={onNext}
      onClose={onClose}
    >
      <Group mx="md" mb="sm" gap="xs" justify="space-between">
        <SegmentedControl<"pdf" | "details">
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
        <PdfReader
          key={file.id}
          contract={{ id: file.sample, name: file.name, files: file.files }}
          waitingFor={getWaitingFor(file)}
        />
      ) : (
        <SidePanelContent>{details}</SidePanelContent>
      )}
    </SidePanel>
  );
};

/** Nobody once it's refused, cancelled or signed. */
const getWaitingFor = ({ signing }: EstateFile) =>
  signing?.status === "sent" || signing?.status === "draft"
    ? signing.signers.filter(({ state }) => state !== "signed").map(({ name }) => name)
    : [];
