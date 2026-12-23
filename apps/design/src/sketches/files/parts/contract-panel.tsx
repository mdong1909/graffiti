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

import { ContractDetails } from "./contract-details";
import type { FiledContract } from "./filed-contracts";
import { PdfReader } from "./pdf-reader";

import classes from "./contract-panel.module.css";

type ContractPanelProps = {
  contract: FiledContract;
  /** One of its dialogs is open, so a click or Esc there isn't meant for the panel. */
  isBehindDialog: boolean;
  onEdit: () => void;
  onEnd: () => void;
  onChange: (changes: Partial<FiledContract>) => void;
  /** Leave one out at the end of the list. */
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
};

/** A contract's PDF beside the table, or over the whole window. A click outside closes it, except on another row. */
export const ContractPanel = ({
  contract,
  isBehindDialog,
  onEdit,
  onEnd,
  onChange,
  onPrevious,
  onNext,
  onClose,
}: ContractPanelProps) => {
  const isPhone = usePhone() === true;
  const [tab, setTab] = useState<"pdf" | "details">("pdf");
  const [isExpanded, setIsExpanded] = useState(false);
  const fillsWindow = isPhone || isExpanded;
  const isUnchecked = contract.toCheck !== null || contract.confirmedBy === null;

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
        aria-label={contract.name}
        className={classes.panel}
        data-fills-window={fillsWindow || undefined}
      >
        <Drawer.Header>
          <Stack gap={0} miw={0}>
            <Drawer.Title fw={600}>{contract.name}</Drawer.Title>
            <Text size="sm" c="dimmed" truncate>
              {contract.vendor ?? "Vendor not known"}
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
              { value: "pdf", label: contract.files.length === 1 ? "PDF" : "PDFs" },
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
            <PdfReader key={contract.id} contract={contract} />
          ) : (
            <div className={classes.details}>
              <ContractDetails
                contract={contract}
                onEdit={onEdit}
                onEnd={onEnd}
                onChange={onChange}
              />
            </div>
          )}
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  );
};

const Stepper = ({ onPrevious, onNext }: Pick<ContractPanelProps, "onPrevious" | "onNext">) => {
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
          aria-label="Previous contract"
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
          aria-label="Next contract"
          disabled={!onNext}
          onClick={onNext}
        >
          <CaretRightIcon size={16} />
        </ActionIcon>
      </Tooltip>
    </>
  );
};
