import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { IssueStatusMark } from "@graffiti/ui/issues/IssueStatusPicker";
import { ActionIcon } from "@mantine/core";
import { ArrowsClockwiseIcon, CheckCircleIcon } from "@phosphor-icons/react";

import type { Issue } from "./estate-issues";

type StatusButtonProps = {
  issue: Issue;
  onChange: (status: IssueStatus) => void;
  /** Servicing is finished by recording the visit, so its mark opens it instead. */
  onOpen: () => void;
};

/** An issue's status as a mark to press, or the mark of one that repeats. */
export const StatusButton = ({ issue, onChange, onOpen }: StatusButtonProps) => {
  const { title, status, visit } = issue;

  if (!visit) {
    return <IssueStatusMark title={title} status={status} onChange={onChange} />;
  }

  const isDone = status === IssueStatus.DONE;

  return (
    <ActionIcon
      variant="subtle"
      color={isDone ? "positive" : "gray"}
      aria-label={`${title} ${isDone ? "is done" : "repeats"}`}
      onClick={onOpen}
    >
      {isDone ? <CheckCircleIcon size={18} weight="fill" /> : <ArrowsClockwiseIcon size={18} />}
    </ActionIcon>
  );
};
