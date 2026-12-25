import { ActionIcon, Button, Menu } from "@mantine/core";
import {
  ArrowsClockwiseIcon,
  CaretDownIcon,
  CheckCircleIcon,
  CircleHalfIcon,
  CircleIcon,
} from "@phosphor-icons/react";
import type { ReactElement } from "react";

import type { Issue, IssueStatus } from "./estate-issues";
import { STATUS_NAMES } from "./use-issues";

const STATUS_LOOKS = {
  todo: { icon: CircleIcon, color: "gray" },
  doing: { icon: CircleHalfIcon, color: "blue" },
  done: { icon: CheckCircleIcon, color: "positive" },
} as const;

const STATUSES: ReadonlyArray<IssueStatus> = ["todo", "doing", "done"];

type StatusButtonProps = {
  issue: Issue;
  onChange: (status: IssueStatus) => void;
  /** Servicing is finished by recording the visit, so its mark opens it instead. */
  onOpen: () => void;
};

/** An issue's status as a mark to press, or the mark of one that repeats. */
export const StatusButton = ({ issue, onChange, onOpen }: StatusButtonProps) => {
  const { title, status, visit } = issue;
  const { icon: Glyph, color } = STATUS_LOOKS[status];
  const isDone = status === "done";

  if (visit && !isDone) {
    return (
      <ActionIcon variant="subtle" color="gray" aria-label={`${title} repeats`} onClick={onOpen}>
        <ArrowsClockwiseIcon size={18} />
      </ActionIcon>
    );
  }

  const mark = (
    <ActionIcon
      variant="subtle"
      color={color}
      aria-label={`${title}: ${STATUS_NAMES[status]}`}
      onClick={visit ? onOpen : undefined}
    >
      <Glyph size={18} weight={status === "todo" ? "regular" : "fill"} />
    </ActionIcon>
  );

  if (visit) {
    return mark;
  }

  return (
    <StatusMenu status={status} onChange={onChange}>
      {mark}
    </StatusMenu>
  );
};

type StatusMenuProps = {
  status: IssueStatus;
  onChange: (status: IssueStatus) => void;
  /** What opens it. */
  children: ReactElement;
};

const StatusMenu = ({ status, onChange, children }: StatusMenuProps) => (
  <Menu position="bottom-start">
    <Menu.Target>{children}</Menu.Target>
    <Menu.Dropdown>
      {STATUSES.map((each) => (
        <Menu.Item
          key={each}
          leftSection={<StatusGlyph status={each} />}
          aria-current={each === status || undefined}
          onClick={() => onChange(each)}
        >
          {STATUS_NAMES[each]}
        </Menu.Item>
      ))}
    </Menu.Dropdown>
  </Menu>
);

/** A status in words, to press and change. */
export const StatusPicker = ({ status, onChange }: Omit<StatusMenuProps, "children">) => (
  <StatusMenu status={status} onChange={onChange}>
    <Button
      variant="subtle"
      color="gray"
      size="compact-sm"
      aria-label={`Status: ${STATUS_NAMES[status]}`}
      leftSection={<StatusGlyph status={status} />}
      rightSection={<CaretDownIcon size={12} />}
    >
      {STATUS_NAMES[status]}
    </Button>
  </StatusMenu>
);

const StatusGlyph = ({ status }: { status: IssueStatus }) => {
  const { icon: Glyph, color } = STATUS_LOOKS[status];

  return (
    <Glyph
      size={14}
      weight={status === "todo" ? "regular" : "fill"}
      color={`var(--mantine-color-${color}-6)`}
    />
  );
};
