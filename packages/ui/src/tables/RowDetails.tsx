import { ActionIcon, CloseButton, Drawer, Group, Stack, Text } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { CaretDownIcon, CaretUpIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { FactGrid } from "../FactGrid.tsx";

import classes from "./RowDetails.module.css";

type RowFact = {
  /** One or two words. Each is used once. */
  label: string;
  value: ReactNode;
};

type RowDetailsProps = {
  isOpen: boolean;
  title: string;
  description?: ReactNode;
  /** In groups that belong together. A phone runs them on, so put the main ones first. */
  facts: ReadonlyArray<ReadonlyArray<RowFact>>;
  /** Where the rest is: a default `Button` to the row's own page. */
  action?: ReactNode;
  /** Opens the row above or below. Leave one out where there's none. */
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
};

/**
 * What's known about the row open in a `DataTable`: a drawer over the page's right edge, or a panel along the
 * bottom on a phone. The table keeps its width and still works, so the next row can be opened from it. Put it
 * right after the table, in the same column.
 */
export const RowDetails = (props: RowDetailsProps) => {
  const isWide = useMediaQuery("(min-width: 48em)", true);

  return isWide ? <DetailsDrawer {...props} /> : <DetailsPanel {...props} />;
};

// No overlay or focus trap, so the table behind it can still be used.
const DetailsDrawer = ({
  isOpen,
  title,
  description,
  facts,
  action,
  onPrevious,
  onNext,
  onClose,
}: RowDetailsProps) => (
  <Drawer.Root
    opened={isOpen}
    onClose={onClose}
    position="right"
    size={360}
    offset={12}
    radius="lg"
    trapFocus={false}
    lockScroll={false}
    closeOnClickOutside={false}
    // By the time it closes there's no row to show, so it would slide out empty.
    transitionProps={{ exitDuration: 0 }}
  >
    <Drawer.Content aria-label={title}>
      <Drawer.Header>
        <div>
          <Drawer.Title fw={600}>{title}</Drawer.Title>
          <Text size="sm" c="dimmed">
            {description}
          </Text>
        </div>
        <Group gap={2} wrap="nowrap" ml="auto">
          <RowStepper onPrevious={onPrevious} onNext={onNext} />
          <Drawer.CloseButton ml={0} aria-label="Close" />
        </Group>
      </Drawer.Header>
      <Drawer.Body>
        <Stack gap="lg">
          <FactGrid groups={facts} />
          {action}
        </Stack>
      </Drawer.Body>
    </Drawer.Content>
  </Drawer.Root>
);

const DetailsPanel = ({
  isOpen,
  title,
  description,
  facts,
  action,
  onPrevious,
  onNext,
  onClose,
}: RowDetailsProps) =>
  isOpen && (
    <section className={classes.panel} aria-label={title}>
      <Group justify="space-between" wrap="nowrap" align="flex-start">
        <div>
          <Text fw={600}>{title}</Text>
          <Text size="sm" c="dimmed">
            {description}
          </Text>
        </div>
        <Group gap={2} wrap="nowrap">
          <RowStepper onPrevious={onPrevious} onNext={onNext} />
          <CloseButton aria-label="Close" onClick={onClose} />
        </Group>
      </Group>
      <dl className={classes.facts}>
        {facts.flat().map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {action}
    </section>
  );

const RowStepper = ({ onPrevious, onNext }: Pick<RowDetailsProps, "onPrevious" | "onNext">) => (
  <>
    <ActionIcon
      variant="subtle"
      color="gray"
      aria-label="Previous row"
      disabled={!onPrevious}
      onClick={onPrevious}
    >
      <CaretUpIcon size={16} />
    </ActionIcon>
    <ActionIcon
      variant="subtle"
      color="gray"
      aria-label="Next row"
      disabled={!onNext}
      onClick={onNext}
    >
      <CaretDownIcon size={16} />
    </ActionIcon>
  </>
);
