import { Notice } from "@graffiti/ui/Notice";
import { SidePanel, SidePanelContent, SidePanelTop } from "@graffiti/ui/SidePanel";
import { Box, Button, Group, SegmentedControl, Stack } from "@mantine/core";
import { LockSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import type { EstateFile } from "./estate-files";
import { FileProject } from "./file-project";
import { formatDay } from "./filed-contracts";
import { PdfReader, PhotoReader } from "./pdf-reader";

type ReadingPanelProps = {
  file: EstateFile;
  /** One of its dialogs is open, so a click or Esc there isn't meant for the panel. */
  isBehindDialog: boolean;
  details: ReactNode;
  /** Its tags, on both tabs. Left out for a bid nobody can open yet. */
  tags?: ReactNode;
  /** Beside the tabs: what to do with the file. */
  actions?: ReactNode;
  /** Leave one out at the end of the list. */
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
};

/** A file's PDF or photo at the side, or over the whole window. A click outside closes it, except on another file. */
export const ReadingPanel = ({
  file,
  isBehindDialog,
  details,
  tags,
  actions,
  onPrevious,
  onNext,
  onClose,
}: ReadingPanelProps) => {
  const [tab, setTab] = useState<"file" | "details">("file");

  return (
    <SidePanel
      title={file.name}
      description={file.vendor ?? undefined}
      stepsThrough="file"
      isBehindDialog={isBehindDialog}
      onPrevious={onPrevious}
      onNext={onNext}
      onClose={onClose}
    >
      <SidePanelTop>
        <Group mx="md" mb="sm" gap="xs" justify="space-between">
          <SegmentedControl<"file" | "details">
            size="xs"
            flex={actions ? undefined : 1}
            aria-label="What to show"
            data={[
              { value: "file", label: file.photo === undefined ? "PDF" : "Photo" },
              { value: "details", label: "Details" },
            ]}
            value={tab}
            onChange={setTab}
          />
          {actions && <Group gap="xs">{actions}</Group>}
        </Group>
        {file.issue && (
          <Box mx="md" mb="xs">
            <FileProject issue={file.issue} />
          </Box>
        )}
        {tags && (
          <Box mx="md" mb="sm">
            {tags}
          </Box>
        )}
      </SidePanelTop>
      {tab === "file" ? (
        file.opensOn !== undefined ? (
          <SidePanelContent>
            <Stack gap="md" align="flex-start">
              <Notice tone="info" icon={LockSimpleIcon}>
                This bid is encrypted. Nobody here can open it until the tender closes on{" "}
                {formatDay(file.opensOn)}.
              </Notice>
              <Button variant="default">Open tender</Button>
            </Stack>
          </SidePanelContent>
        ) : file.photo === undefined ? (
          <PdfReader
            key={file.id}
            contract={{ id: file.sample, name: file.name, files: file.files }}
            waitingFor={getWaitingFor(file)}
          />
        ) : (
          <PhotoReader key={file.id} src={file.photo} name={file.name} />
        )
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
