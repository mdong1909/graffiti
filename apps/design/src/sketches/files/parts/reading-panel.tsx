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
import type { ReactNode } from "react";

import type { EstateFile } from "./estate-files";
import { isUnchecked } from "./file-details";
import { PdfReader } from "./pdf-reader";

import classes from "./panel.module.css";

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

/** A file's PDF beside the table, or over the whole window. A click outside closes it, except on another file. */
export const ReadingPanel = ({
  file,
  isBehindDialog,
  details,
  actions,
  onPrevious,
  onNext,
  onClose,
}: ReadingPanelProps) => {
  const isPhone = usePhone() === true;
  const [tab, setTab] = useState<"pdf" | "details">("pdf");
  const [isExpanded, setIsExpanded] = useState(false);
  const fillsWindow = isPhone || isExpanded;

  const panel = useClickOutside<HTMLDivElement>(
    ({ target }) => {
      // A row or tile opens itself in the panel, and the panel's own menus and popovers are drawn outside it.
      if (
        target instanceof Element &&
        target.closest("tbody tr, [data-opens-file], [role='menu'], .mantine-Popover-dropdown")
      ) {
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
              {file.vendor ?? `Added by ${file.addedBy}`}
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
            <SegmentedControl<"pdf" | "details">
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
                      <CountBadge count={isUnchecked(file) ? 1 : 0} tone="warning" />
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
            <PdfReader
              key={file.id}
              contract={{ id: file.sample, name: file.name, files: file.files }}
              waitingFor={getWaitingFor(file)}
            />
          ) : (
            <div className={classes.details}>{details}</div>
          )}
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  );
};

/** Nobody once it's refused, cancelled or signed. */
const getWaitingFor = ({ signing }: EstateFile) =>
  signing?.status === "sent" || signing?.status === "draft"
    ? signing.signers.filter(({ state }) => state !== "signed").map(({ name }) => name)
    : [];

const Stepper = ({ onPrevious, onNext }: Pick<ReadingPanelProps, "onPrevious" | "onNext">) => {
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
