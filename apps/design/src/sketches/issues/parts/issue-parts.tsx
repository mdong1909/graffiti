import { Badge } from "@graffiti/ui/Badge";
import { IssueDueMenu } from "@graffiti/ui/issues/IssueDueMenu";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { Notice } from "@graffiti/ui/Notice";
import { OverlapStack } from "@graffiti/ui/OverlapStack";
import { RowList } from "@graffiti/ui/RowList";
import { ActionIcon, Button } from "@mantine/core";
import { ArrowLeftIcon, GavelIcon, SignatureIcon } from "@phosphor-icons/react";
import { useEffect, useRef } from "react";

import { formatDays, formatShortDay } from "../../../estate/days";
import { VIEWER } from "../../../estate/settings/people";
import { TODAY } from "../../files/parts/filed-contracts";
import { getQuietDays, isOverdue, isQuiet } from "./estate-issues";
import type { Issue } from "./estate-issues";
import { IssueDue } from "./issue-rows";
import { IssueTimeline } from "./issue-timeline";
import { OwnerFace } from "./owner-face";
import type { Issues } from "./use-issues";
import { VisitRecorder } from "./visit-recorder";

/** What a pane needs to show one issue beside the list. */
export type IssuePaneProps = {
  issue: Issue;
  desk: Issues;
  /** Starts an issue about the same equipment, from regular servicing. */
  onFoundProblem?: () => void;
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
  issue.visit &&
  onFoundProblem && (
    <VisitRecorder
      visit={issue.visit}
      onRecord={(itemIds, doneOn, reports) =>
        desk.recordVisit(issue.number, itemIds, doneOn, reports)
      }
      onFoundProblem={onFoundProblem}
    />
  );

/** A schedule sets it for regular servicing. */
export const DueFact = ({ issue, desk }: PartProps) => {
  const { number, dueOn, visit } = issue;

  if (visit) {
    return <IssueDue issue={issue} isBare />;
  }

  return (
    <IssueDueMenu
      dueOn={dueOn || null}
      label={dueOn === "" ? null : formatShortDay(dueOn, TODAY)}
      isOverdue={isOverdue(issue, TODAY)}
      onChange={(next) => desk.setDueOn(number, next ?? "")}
    />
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

/** What people said and what happened. A new one comes into view. */
export const IssueActivity = ({ issue, desk }: PartProps) => {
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
        entries={entries}
        onEdit={(id, text) => desk.editComment(number, id, text)}
        onDelete={(id) => desk.deleteComment(number, id)}
      />
      <div ref={end} />
    </div>
  );
};
