import { GroupedTable } from "@graffiti/ui/tables/GroupedTable";
import type { TableGroup } from "@graffiti/ui/tables/GroupedTable";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Group, Text, UnstyledButton } from "@mantine/core";

import { getNews } from "./estate-issues";
import type { Issue, IssueStatus } from "./estate-issues";
import { IssueAge, IssueDue } from "./issue-rows";
import { OwnerFace } from "./owner-face";
import { StatusButton } from "./status-button";

import classes from "./issues.module.css";

type IssueTableProps = {
  groups: ReadonlyArray<{ title: string; issues: ReadonlyArray<Issue> }>;
  onOpen: (number: number) => void;
  onStatus: (number: number, status: IssueStatus) => void;
};

/** Issues in columns, under folding headings, as Asana lists tasks. */
export const IssueTable = ({ groups, onOpen, onStatus }: IssueTableProps) => (
  <GroupedTable
    label="Issues"
    columns={[
      {
        key: "title",
        label: "Issue",
        minWidth: 200,
        render: ({ issue }) => (
          <div className={classes.titleCell}>
            <StatusButton
              issue={issue}
              onChange={(status) => onStatus(issue.number, status)}
              onOpen={() => onOpen(issue.number)}
            />
            <UnstyledButton className={classes.open} onClick={() => onOpen(issue.number)}>
              {issue.title}
            </UnstyledButton>
          </div>
        ),
      },
      {
        key: "owner",
        label: "Owner",
        render: ({ issue }) => <OwnerFace owner={issue.owner} size={24} />,
      },
      {
        key: "due",
        label: "Due",
        render: ({ issue }) =>
          issue.dueOn === "" ? <NoValue>No date</NoValue> : <IssueDue isBare issue={issue} />,
      },
      {
        key: "news",
        label: "Latest news",
        minWidth: 180,
        render: ({ issue }) => (
          <Text size="xs" c="dimmed" truncate className={classes.news}>
            {getNews(issue)}
          </Text>
        ),
      },
      {
        key: "age",
        label: "Updated",
        render: ({ issue }) => (
          <Group gap={0} fz="xs">
            <IssueAge issue={issue} />
          </Group>
        ),
      },
    ]}
    groups={groups.map(({ title, issues }): TableGroup<Row> => ({
      name: title,
      rows: issues.map((issue) => ({ id: String(issue.number), issue })),
    }))}
  />
);

type Row = { id: string; issue: Issue };
