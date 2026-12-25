import { Badge } from "@graffiti/ui/Badge";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { Notice } from "@graffiti/ui/Notice";
import { OverlapStack } from "@graffiti/ui/OverlapStack";
import { RowList } from "@graffiti/ui/RowList";
import { ActionIcon, Button, Group, Popover, Stack, TextInput } from "@mantine/core";
import { ArrowLeftIcon, CalendarBlankIcon, GavelIcon, SignatureIcon } from "@phosphor-icons/react";
import { useEffect, useRef } from "react";

import { formatDays, formatShortDay } from "../../../estate/days";
import { VIEWER } from "../../../estate/settings/people";
import { TODAY } from "../../files/parts/filed-contracts";
import { VisitRecorder } from "../../maintenance/parts/visit-recorder";
import { getQuietDays, isOverdue, isQuiet } from "./estate-issues";
import type { Issue } from "./estate-issues";
import { IssueTimeline } from "./issue-timeline";
import { OwnerFace } from "./owner-face";
import type { Issues } from "./use-issues";

/** What a pane needs to show one issue beside the list. */
export type IssuePaneProps = {
  issue: Issue;
  desk: Issues;
  /** Starts an issue about the same equipment. */
  onFoundProblem: () => void;
  /** Back to the list, on a phone. */
  onBack: () => void;
};

type PartProps = Pick<IssuePaneProps, "issue" | "desk">;

export const BackButton = ({ onClick }: { onClick: () => void }) => (
  <ActionIcon variant="subtle" color="gray" aria-label="Back to Issues" onClick={onClick}>
    <ArrowLeftIcon size={18} />
  </ActionIcon>
);

export const QuietNotice = ({ issue }: { issue: Issue }) =>
  isQuiet(issue, TODAY) && (
    <Notice tone="warning">
      {`No update for ${formatDays(getQuietDays(issue, TODAY))}. Say where it stands, even if nothing has changed.`}
    </Notice>
  );

/** For regular servicing, which is finished by recording the visit. */
export const IssueVisit = ({ issue, desk, onFoundProblem }: Omit<IssuePaneProps, "onBack">) =>
  issue.visit && (
    <VisitRecorder
      visit={issue.visit}
      onRecord={(itemIds, doneOn, reports) =>
        desk.recordVisit(issue.number, itemIds, doneOn, reports)
      }
      onFoundProblem={onFoundProblem}
    />
  );

type DueMenuProps = PartProps & {
  /** The date alone, beside a label that says what it is. */
  isDateOnly?: boolean;
};

/** When it's due, to press and change. A schedule sets it for regular servicing. */
export const DueMenu = ({ issue, desk, isDateOnly = false }: DueMenuProps) => {
  const { number, dueOn, visit } = issue;

  return (
    <Popover position="bottom-start" shadow="md" disabled={visit !== null}>
      <Popover.Target>
        <Button
          variant="subtle"
          size="compact-sm"
          color={isOverdue(issue, TODAY) ? "red" : "gray"}
          leftSection={<CalendarBlankIcon size={16} />}
        >
          {getDueLabel(dueOn, isDateOnly)}
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs">
          <TextInput
            type="date"
            label="Due"
            value={dueOn}
            onChange={(event) => desk.setDueOn(number, event.currentTarget.value)}
          />
          {dueOn !== "" && (
            <Button size="compact-sm" variant="default" onClick={() => desk.setDueOn(number, "")}>
              Remove
            </Button>
          )}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
};

export const Followers = ({ issue }: { issue: Issue }) =>
  issue.followers.length > 0 && (
    <OverlapStack
      size={24}
      items={issue.followers.map((name) => ({
        key: name,
        name,
        mark: <OwnerFace owner={name} size={24} />,
      }))}
    />
  );

/** The owner hears about it anyway. */
export const FollowButton = ({ issue, desk }: PartProps) =>
  issue.owner !== VIEWER && (
    <Button size="compact-sm" variant="default" onClick={() => desk.toggleFollowing(issue.number)}>
      {issue.followers.includes(VIEWER) ? "Unfollow" : "Follow"}
    </Button>
  );

export const Categories = ({ issue }: { issue: Issue }) => (
  <Group gap={6}>
    {issue.categories.map((name) => (
      <Badge key={name}>{name}</Badge>
    ))}
  </Group>
);

export const LinkRows = ({ links }: Pick<Issue, "links">) => (
  <RowList bordered>
    {links.map((link) => (
      <ListRow
        key={link.name}
        mark={
          link.kind === "tender" ? (
            <Mark color="teal" icon={GavelIcon} />
          ) : (
            <Mark color="violet" icon={SignatureIcon} />
          )
        }
        title={link.name}
        summary={link.about}
        status={
          <Badge tone={link.state === "Signed" ? "positive" : "info"} size="xs">
            {link.state}
          </Badge>
        }
      />
    ))}
  </RowList>
);

type IssueActivityProps = PartProps & {
  /** Leaves out what happened between the comments. */
  isCommentsOnly?: boolean;
};

/** What people said and what happened. A new one comes into view. */
export const IssueActivity = ({ issue, desk, isCommentsOnly = false }: IssueActivityProps) => {
  const { number, entries } = issue;
  const end = useRef<HTMLDivElement>(null);
  const shownCount = useRef(entries.length);

  useEffect(() => {
    if (entries.length > shownCount.current) {
      end.current?.scrollIntoView({ block: "end" });
    }

    shownCount.current = entries.length;
  }, [entries.length]);

  return (
    <div>
      <IssueTimeline
        entries={isCommentsOnly ? entries.filter(({ kind }) => kind === "comment") : entries}
        onEdit={(id, text) => desk.editComment(number, id, text)}
        onDelete={(id) => desk.deleteComment(number, id)}
      />
      <div ref={end} />
    </div>
  );
};

const getDueLabel = (dueOn: string, isDateOnly: boolean) => {
  if (dueOn === "") {
    return "Add a due date";
  }

  const day = formatShortDay(dueOn, TODAY);

  return isDateOnly ? day : `Due ${day}`;
};
