import { usePhone } from "@graffiti/client/phone.ts";
import { CountBadge } from "@graffiti/ui/CountBadge";
import { ActionIcon, Drawer, Group, SegmentedControl, Stack, Text, Tooltip } from "@mantine/core";
import { useClickOutside, useHotkeys } from "@mantine/hooks";
import {
  ArrowsInSimpleIcon,
  ArrowsOutSimpleIcon,
  CaretLeftIcon,
  CaretRightIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { FileDetails, hasUncheckedDates } from "./file-details";
import { getMissing } from "./get-missing";
import { PdfReader } from "./pdf-reader";
import type { FileRow } from "./views";

import classes from "./file-panel.module.css";

type FilePanelProps = {
  file: FileRow;
  /** One of its dialogs is open, so a click or Esc there isn't meant for the panel. */
  isBehindDialog: boolean;
  onEdit: () => void;
  onEnd: () => void;
  onDelete: () => void;
  /** Leave one out at the end of the list. */
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
};

/** A file's PDF beside the table, or over the whole window. A click outside closes it, except on another row. */
export const FilePanel = ({
  file,
  isBehindDialog,
  onEdit,
  onEnd,
  onDelete,
  onPrevious,
  onNext,
  onClose,
}: FilePanelProps) => {
  const isPhone = usePhone() === true;
  const [tab, setTab] = useState<"pdf" | "details">("pdf");
  const [isExpanded, setIsExpanded] = useState(false);
  const fillsWindow = isPhone || isExpanded;
  const isUnchecked = getMissing(file).length > 0 || hasUncheckedDates(file);

  const panel = useClickOutside<HTMLDivElement>(
    ({ target }) => {
      // A row opens itself in the panel, or closes it if it's the one open.
      if (target instanceof Element && target.closest("tbody tr")) {
        return;
      }

      onClose();
    },
    null,
    undefined,
    !isBehindDialog,
  );

  return (
    <Drawer.Root
      opened
      onClose={onClose}
      closeOnEscape={!isBehindDialog}
      position="right"
      size={fillsWindow ? "100%" : "55vw"}
      offset={fillsWindow ? 0 : 12}
      radius={fillsWindow ? 0 : "lg"}
      trapFocus={false}
      lockScroll={false}
      closeOnClickOutside={false}
    >
      <Drawer.Content
        ref={panel}
        aria-label={file.name}
        className={classes.panel}
        data-fills-window={fillsWindow || undefined}
      >
        <Drawer.Header>
          <Stack gap={0} miw={0}>
            <Drawer.Title fw={600}>{file.name}</Drawer.Title>
            <Text size="sm" c="dimmed" truncate>
              {file.vendor ?? `Added by ${file.addedBy ?? "someone"}`}
            </Text>
          </Stack>
          <Group gap={2} wrap="nowrap" ml="auto">
            <Stepper onPrevious={onPrevious} onNext={onNext} />
            {!isPhone && (
              <Tooltip label={isExpanded ? "Back to the side" : "Full screen"}>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label={isExpanded ? "Back to the side" : "Full screen"}
                  onClick={() => setIsExpanded(!isExpanded)}
                >
                  {isExpanded ? (
                    <ArrowsInSimpleIcon size={16} />
                  ) : (
                    <ArrowsOutSimpleIcon size={16} />
                  )}
                </ActionIcon>
              </Tooltip>
            )}
            <Drawer.CloseButton ml={0} aria-label="Close" />
          </Group>
        </Drawer.Header>
        <Drawer.Body className={classes.body}>
          <SegmentedControl<"pdf" | "details">
            size="xs"
            mx="md"
            mb="sm"
            aria-label="What to show"
            data={[
              { value: "pdf", label: "PDF" },
              {
                value: "details",
                label: (
                  <Group gap={6} wrap="nowrap" justify="center">
                    Details
                    <CountBadge count={isUnchecked ? 1 : 0} tone="warning" />
                  </Group>
                ),
              },
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === "pdf" ? (
            <PdfReader key={file.pdfId} pdfId={file.pdfId} />
          ) : (
            <div className={classes.details}>
              <FileDetails file={file} onEdit={onEdit} onEnd={onEnd} onDelete={onDelete} />
            </div>
          )}
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  );
};

const Stepper = ({ onPrevious, onNext }: Pick<FilePanelProps, "onPrevious" | "onNext">) => {
  useHotkeys([
    ["ArrowLeft", () => onPrevious?.()],
    ["ArrowRight", () => onNext?.()],
  ]);

  return (
    <>
      <Tooltip label="Previous (←)">
        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label="Previous file"
          disabled={!onPrevious}
          onClick={onPrevious}
        >
          <CaretLeftIcon size={16} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label="Next (→)">
        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label="Next file"
          disabled={!onNext}
          onClick={onNext}
        >
          <CaretRightIcon size={16} />
        </ActionIcon>
      </Tooltip>
    </>
  );
};
