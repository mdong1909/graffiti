import type { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { ProjectLabel } from "@graffiti/ui/issues/ProjectLabel";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Text } from "@mantine/core";

import { formatAge, formatDays, formatShortDay } from "../../../estate/days";
import { TODAY } from "../../files/parts/filed-contracts";
import { getLastUpdate, getNews, getQuietDays, isOverdue, isQuiet } from "./estate-issues";
import type { Issue } from "./estate-issues";
import { OwnerFace } from "./owner-face";
import { StatusButton } from "./status-button";

import classes from "./issues.module.css";

type IssueRowsProps = {
  issues: ReadonlyArray<Issue>;
  onOpen: (number: number) => void;
  /** Leave it out where the status can't be changed from the row. */
  onStatus?: (number: number, status: IssueStatus) => void;
};

/** Issues with who has each and its latest news. */
export const IssueRows = ({ issues, onOpen, onStatus }: IssueRowsProps) => (
  <RowList bordered>
    {issues.map((issue) => (
      <IssueRow key={issue.number} issue={issue} onOpen={onOpen} onStatus={onStatus} />
    ))}
  </RowList>
);

type IssueRowProps = Omit<IssueRowsProps, "issues"> & {
  issue: Issue;
  isSelected?: boolean;
  /** It has news the viewer hasn't seen. */
  isUnread?: boolean;
  /** Its project. Left out where every row would say the same. */
  project?: string | undefined;
};

export const IssueRow = ({
  issue,
  onOpen,
  onStatus,
  isSelected,
  isUnread,
  project,
}: IssueRowProps) => (
  <ListRow
    start={
      onStatus && (
        <span className={classes.status}>
          <StatusButton
            issue={issue}
            onChange={(status) => onStatus(issue.number, status)}
            onOpen={() => onOpen(issue.number)}
          />
        </span>
      )
    }
    mark={<OwnerFace owner={issue.owner} />}
    title={<span className={classes.wraps}>{issue.title}</span>}
    summary={<span className={classes.wraps}>{`#${issue.number} · ${getNews(issue)}`}</span>}
    extra={project && <ProjectLabel name={project} />}
    time={<IssueAge issue={issue} />}
    status={isUnread ? "unread" : getDue(issue)}
    dim={issue.status === "DONE"}
    selected={isSelected}
    unread={isUnread}
    onClick={() => onOpen(issue.number)}
  />
);

/** A row with no due date leaves its place empty. */
const getDue = (issue: Issue) =>
  issue.dueOn === "" || issue.status === "DONE" ? undefined : <IssueDue issue={issue} />;

/** How long it has been quiet, or when it last had news. */
const IssueAge = ({ issue }: { issue: Issue }) => {
  if (isQuiet(issue, TODAY)) {
    return (
      <Text span inherit c="var(--mantine-color-yellow-text)">
        {`Quiet ${formatDays(getQuietDays(issue, TODAY))}`}
      </Text>
    );
  }

  const last = getLastUpdate(issue) ?? issue.entries[0];

  // Nothing is expected of servicing before it's due.
  if (!last || (issue.visit && issue.status !== "DONE")) {
    return null;
  }

  return (
    <Text span inherit c="dimmed">
      {formatAge(last.on, TODAY)}
    </Text>
  );
};

type IssueDueProps = {
  issue: Issue;
  /** Under a heading that says what it is. */
  isBare?: boolean;
};

export const IssueDue = ({ issue, isBare = false }: IssueDueProps) => {
  const { dueOn, status } = issue;

  if (dueOn === "" || status === "DONE") {
    return undefined;
  }

  const day = formatShortDay(dueOn, TODAY);
  const isLate = isOverdue(issue, TODAY);

  return (
    <Text span size="xs" c={isLate ? "var(--mantine-color-red-text)" : "dimmed"}>
      {isBare ? day : `${isLate ? "Was due" : "Due"} ${day}`}
    </Text>
  );
};
