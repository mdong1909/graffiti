import { usePhone } from "@graffiti/client/phone.ts";
import { CountBadge } from "@graffiti/ui/CountBadge";
import { ActionIcon, Button, Drawer, Group, SegmentedControl, Stack, Text } from "@mantine/core";
import { useClickOutside } from "@mantine/hooks";
import { ArrowsInSimpleIcon, ArrowsOutSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { getMainAction, isWaitingForYou } from "./estate-files";
import type { EstateFile, MainAction } from "./estate-files";
import { hasUncheckedDates } from "./file-details";
import { PdfReader } from "./pdf-reader";

import classes from "./contract-panel.module.css";

type Tab = "pdf" | "signing" | "details";

type FilePanelProps = {
  file: EstateFile;
  /** One of its dialogs is open, so a click or Esc there isn't meant for the panel. */
  isBehindDialog: boolean;
  signing: ReactNode;
  details: ReactNode;
  onAction: (action: MainAction) => void;
  onClose: () => void;
};

/** A file beside the table: its PDF, who signs it, and what's known about it, with the next thing to do. */
export const FilePanel = ({
  file,
  isBehindDialog,
  signing,
  details,
  onAction,
  onClose,
}: FilePanelProps) => {
  const isPhone = usePhone() === true;
  const [tab, setTab] = useState<Tab>("pdf");
  const [isExpanded, setIsExpanded] = useState(false);
  const fillsWindow = isPhone || isExpanded;
  const action = getMainAction(file);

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
              {file.vendor ?? `Added by ${file.addedBy}`}
            </Text>
          </Stack>
          <Group gap={2} wrap="nowrap" ml="auto">
            {!isPhone && (
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={isExpanded ? "Back to the side" : "Full screen"}
                onClick={() => setIsExpanded(!isExpanded)}
              >
                {isExpanded ? <ArrowsInSimpleIcon size={18} /> : <ArrowsOutSimpleIcon size={18} />}
              </ActionIcon>
            )}
            <Drawer.CloseButton ml={0} aria-label="Close" />
          </Group>
        </Drawer.Header>
        <Drawer.Body className={classes.body}>
          <Group px="md" mb="sm" gap="sm" justify="space-between">
            <SegmentedControl<Tab>
              size="xs"
              aria-label="What to show"
              data={[
                { value: "pdf", label: "PDF" },
                {
                  value: "signing",
                  label: <TabLabel isMarked={isWaitingForYou(file)}>Signing</TabLabel>,
                },
                {
                  value: "details",
                  label: <TabLabel isMarked={hasUncheckedDates(file)}>Details</TabLabel>,
                },
              ]}
              value={tab}
              onChange={setTab}
            />
            {action && (
              <Button
                size="xs"
                variant={ACTIONS[action].isQuiet ? "default" : "filled"}
                onClick={() => onAction(action)}
              >
                {ACTIONS[action].label}
              </Button>
            )}
          </Group>
          {tab === "pdf" ? (
            <PdfReader
              key={file.id}
              contract={{ id: file.sample, name: file.name, files: file.files }}
            />
          ) : (
            <div className={classes.details}>{tab === "signing" ? signing : details}</div>
          )}
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  );
};

const TabLabel = ({ isMarked, children }: { isMarked: boolean; children: ReactNode }) => (
  <Group gap={6} wrap="nowrap" justify="center">
    {children}
    <CountBadge count={isMarked ? 1 : 0} tone="warning" />
  </Group>
);

const ACTIONS: Record<MainAction, { label: string; isQuiet?: boolean }> = {
  request: { label: "Request signatures", isQuiet: true },
  continue: { label: "Continue draft" },
  sign: { label: "Sign" },
  resend: { label: "Send a reminder", isQuiet: true },
};
