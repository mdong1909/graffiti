import { usePhone } from "@graffiti/client/phone.ts";
import { CountBadge } from "@graffiti/ui/CountBadge";
import { ActionIcon, Drawer, Group, SegmentedControl, Stack, Text, Tooltip } from "@mantine/core";
import { useClickOutside, useHotkeys, useWindowEvent } from "@mantine/hooks";
import {
  ArrowsInSimpleIcon,
  ArrowsOutSimpleIcon,
  CaretLeftIcon,
  CaretRightIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { FileDetails, hasUncheckedDates } from "./file-details";
import { getMissing } from "./get-missing";
import { hasDialogOver } from "./has-dialog-over";
import { PdfReader } from "./pdf-reader";
import type { FileRow } from "./views";

import classes from "./file-panel.module.css";

type PanelTab = "pdf" | "details";

type FilePanelProps = {
  file: FileRow;
  /** One of its dialogs is open, so a click or Esc there isn't meant for the panel. */
  isBehindDialog: boolean;
  /** The tab it opens on. */
  startsOn?: PanelTab;
  /** In place of the plain PDF: one with the fields to sign. */
  pdf?: ReactNode;
  /** Beside the tabs: what to do about its signatures. */
  actions?: ReactNode;
  /** Under its details: who signs it. */
  signing?: ReactNode;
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
  startsOn = "pdf",
  pdf,
  actions,
  signing,
  onEdit,
  onEnd,
  onDelete,
  onPrevious,
  onNext,
  onClose,
}: FilePanelProps) => {
  const isPhone = usePhone() === true;
  const [tab, setTab] = useState(startsOn);
  const [isExpanded, setIsExpanded] = useState(false);
  const fillsWindow = isPhone || isExpanded;
  const isUnchecked = getMissing(file).length > 0 || hasUncheckedDates(file);

  const panel = useClickOutside<HTMLDivElement>(
    ({ target }) => {
      // A row opens itself in the panel, or closes it if it's the one open. Menus and popovers are drawn outside the panel.
      if (hasDialogOver() || (target instanceof Element && target.closest(STAYS_OPEN_FOR))) {
        return;
      }

      onClose();
    },
    null,
    undefined,
    !isBehindDialog,
  );

  // Heard before anything else, while whatever else Esc is about to close is still there to be found.
  useWindowEvent(
    "keydown",
    ({ key }) => {
      if (
        key === "Escape" &&
        !isBehindDialog &&
        !hasDialogOver() &&
        !document.querySelector(MENUS_AND_POPOVERS)
      ) {
        onClose();
      }
    },
    { capture: true },
  );

  return (
    <Drawer.Root
      opened
      onClose={onClose}
      closeOnEscape={false}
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
          <Group mx="md" mb="sm" gap="xs" justify="space-between">
            <SegmentedControl<PanelTab>
              size="xs"
              flex={actions ? undefined : 1}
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
            {actions && <Group gap="xs">{actions}</Group>}
          </Group>
          {tab === "pdf" ? (
            (pdf ?? <PdfReader key={file.pdfId} pdfId={file.pdfId} />)
          ) : (
            <div className={classes.details}>
              <Stack gap="xl">
                <FileDetails file={file} onEdit={onEdit} onEnd={onEnd} onDelete={onDelete} />
                {signing}
              </Stack>
            </div>
          )}
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  );
};

const MENUS_AND_POPOVERS = "[role='menu'], .mantine-Popover-dropdown";

const STAYS_OPEN_FOR = `tbody tr, ${MENUS_AND_POPOVERS}`;

const Stepper = ({ onPrevious, onNext }: Pick<FilePanelProps, "onPrevious" | "onNext">) => {
  useHotkeys([
    ["ArrowLeft", () => !hasDialogOver() && onPrevious?.()],
    ["ArrowRight", () => !hasDialogOver() && onNext?.()],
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
