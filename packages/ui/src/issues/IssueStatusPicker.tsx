import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { ActionIcon, Button, Menu } from "@mantine/core";
import { CaretDownIcon, CheckCircleIcon, CircleHalfIcon, CircleIcon } from "@phosphor-icons/react";
import type { ReactElement } from "react";

type IssueStatusPickerProps = {
  status: IssueStatus;
  onChange: (status: IssueStatus) => void;
};

/** An issue's status in words, to press and change. */
export const IssueStatusPicker = ({ status, onChange }: IssueStatusPickerProps) => (
  <StatusMenu status={status} onChange={onChange}>
    <Button
      variant="subtle"
      color="gray"
      size="compact-sm"
      aria-label={`Status: ${ISSUE_STATUS_NAMES[status]}`}
      leftSection={<StatusGlyph status={status} />}
      rightSection={<CaretDownIcon size={12} />}
    >
      {ISSUE_STATUS_NAMES[status]}
    </Button>
  </StatusMenu>
);

/** The same as only a mark, in a row. */
export const IssueStatusMark = ({
  title,
  status,
  onChange,
}: IssueStatusPickerProps & { title: string }) => (
  <StatusMenu status={status} onChange={onChange}>
    <ActionIcon
      variant="subtle"
      color="gray"
      aria-label={`${title}: ${ISSUE_STATUS_NAMES[status]}`}
    >
      <StatusGlyph status={status} size={18} />
    </ActionIcon>
  </StatusMenu>
);

const StatusMenu = ({
  status,
  onChange,
  children,
}: IssueStatusPickerProps & { children: ReactElement }) => (
  <Menu position="bottom-start">
    <Menu.Target>{children}</Menu.Target>
    <Menu.Dropdown>
      {Object.values(IssueStatus).map((each) => (
        <Menu.Item
          key={each}
          leftSection={<StatusGlyph status={each} />}
          aria-current={each === status || undefined}
          onClick={() => onChange(each)}
        >
          {ISSUE_STATUS_NAMES[each]}
        </Menu.Item>
      ))}
    </Menu.Dropdown>
  </Menu>
);

const StatusGlyph = ({ status, size = 14 }: { status: IssueStatus; size?: number }) => {
  const { icon: Glyph, color } = STATUS_LOOKS[status];

  return (
    <Glyph
      size={size}
      weight={status === IssueStatus.TODO ? "regular" : "fill"}
      color={`var(--mantine-color-${color}-6)`}
    />
  );
};

export const ISSUE_STATUS_NAMES: Readonly<Record<IssueStatus, string>> = {
  [IssueStatus.TODO]: "To do",
  [IssueStatus.DOING]: "In progress",
  [IssueStatus.DONE]: "Done",
};

const STATUS_LOOKS = {
  [IssueStatus.TODO]: { icon: CircleIcon, color: "gray" },
  [IssueStatus.DOING]: { icon: CircleHalfIcon, color: "blue" },
  [IssueStatus.DONE]: { icon: CheckCircleIcon, color: "positive" },
} as const;
