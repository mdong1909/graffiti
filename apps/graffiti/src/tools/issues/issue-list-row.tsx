import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { IssueStatusMark } from "@graffiti/ui/issues/IssueStatusPicker";
import { ProjectLabel } from "@graffiti/ui/issues/ProjectLabel";
import { ListRow } from "@graffiti/ui/ListRow";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { Text } from "@mantine/core";

import { DueNote } from "./due-note";
import { PersonFace } from "./person-face";
import type { IssueRow } from "./views";

import classes from "./issues.module.css";

type IssueListRowProps = {
  issue: IssueRow;
  /** The name of the one it's in. Left out where every row would say the same. */
  project?: string | undefined;
  isSelected: boolean;
  onOpen: () => void;
  onStatus: (status: IssueStatus) => void;
};

/** An issue with who has it and its latest news. */
export const IssueListRow = ({
  issue,
  project,
  isSelected,
  onOpen,
  onStatus,
}: IssueListRowProps) => {
  const { number, title, status, ownerId, ownerName, news, dueOn, isOverdue, isUnread } = issue;
  const isDone = status === IssueStatus.DONE;

  return (
    <ListRow
      start={
        <span className={classes.status}>
          <IssueStatusMark title={title} status={status} onChange={onStatus} />
        </span>
      }
      mark={<PersonFace userId={ownerId} name={ownerName} isAlone />}
      title={<span className={classes.wraps}>{title}</span>}
      summary={<span className={classes.wraps}>{`#${number} · ${news}`}</span>}
      extra={project && <ProjectLabel name={project} />}
      time={
        issue.quietDays === null ? (
          <RelativeTime at={issue.updatedAt} verb="Updated" />
        ) : (
          <Text span inherit c="var(--mantine-color-yellow-text)">
            {`Quiet ${issue.quietDays} days`}
          </Text>
        )
      }
      status={getRowStatus({ isUnread, dueOn: isDone ? null : dueOn, isOverdue })}
      dim={isDone}
      selected={isSelected}
      unread={isUnread}
      onClick={onOpen}
    />
  );
};

const getRowStatus = ({
  isUnread,
  dueOn,
  isOverdue,
}: Pick<IssueRow, "isUnread" | "dueOn" | "isOverdue">) => {
  if (isUnread) {
    return "unread";
  }

  return dueOn ? <DueNote dueOn={dueOn} isOverdue={isOverdue} /> : undefined;
};
