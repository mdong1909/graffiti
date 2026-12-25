import { ToolHomePage } from "@graffiti/shell/layouts/ToolHomePage.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { DayDivider } from "@graffiti/ui/DayDivider";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { NewIssueLine } from "@graffiti/ui/issues/NewIssueLine";
import { ListHeader } from "@graffiti/ui/ListHeader";
import { RowList } from "@graffiti/ui/RowList";
import { SplitView } from "@graffiti/ui/SplitView";
import { ActionIcon, Tooltip } from "@mantine/core";
import { CheckCircleIcon, ChecksIcon, ListChecksIcon } from "@phosphor-icons/react";
import { Fragment, useState } from "react";

import { PEOPLE } from "../../../estate/settings/people";
import { TODAY } from "../../files/parts/filed-contracts";
import { DEFAULT_OWNER, groupIssues, ISSUES, UNREAD_NUMBERS } from "./estate-issues";
import type { Issue } from "./estate-issues";
import { IssueRow } from "./issue-rows";
import { TicketPane } from "./pane-ticket";
import { EMPTY_DRAFT, useIssues } from "./use-issues";

import classes from "./issues.module.css";

type IssueInboxProps = {
  /** The issue open at first. */
  startsAt?: number;
};

type View = "open" | "done";

/** Every issue down the left and the open one beside it. A phone shows one at a time. */
export const IssueInbox = ({ startsAt }: IssueInboxProps) => {
  const desk = useIssues(APP_ISSUES);
  const [openNumber, setOpenNumber] = useState(startsAt ?? null);
  const [view, setView] = useState<View>("open");
  const [owners, setOwners] = useState<ReadonlyArray<string>>([]);
  const [categories, setCategories] = useState<ReadonlyArray<string>>([]);
  const [unread, setUnread] = useState(() => UNREAD_NUMBERS.filter((each) => each !== startsAt));

  const picked = desk.issues.filter(
    (issue) =>
      (owners.length === 0 || owners.includes(issue.owner)) &&
      (categories.length === 0 || issue.categories.some((name) => categories.includes(name))),
  );
  const parts = groupIssues(picked, TODAY);

  const groups = (
    view === "done"
      ? [{ title: "Done", issues: parts.done }]
      : [
          { title: "Gone quiet", issues: parts.quiet },
          { title: "Open", issues: parts.open },
        ]
  ).filter(({ issues }) => issues.length > 0);

  const open = desk.issues.find(({ number }) => number === openNumber);

  const clearFilters = () => {
    setOwners([]);
    setCategories([]);
  };

  /** Shows it too, whatever the list was showing. */
  const onCreate = (title: string) => {
    setView("open");
    clearFilters();

    desk.create({ ...EMPTY_DRAFT, title });

    return true;
  };

  const onOpen = (number: number) => {
    setOpenNumber(number);
    setUnread(unread.filter((each) => each !== number));
  };

  return (
    <ToolHomePage tool={{ name: () => "Issues" }} width="full">
      <SplitView
        listLabel="Issues"
        open={open !== undefined}
        listTop={
          <>
            <ListHeader<View>
              viewsLabel="Issues"
              views={[
                {
                  value: "open",
                  label: "Open",
                  icon: ListChecksIcon,
                  count: unread.length,
                  countLabel: "unread",
                },
                { value: "done", label: "Done", icon: CheckCircleIcon },
              ]}
              view={view}
              onView={(next) => {
                setView(next);
                setOpenNumber(null);
              }}
              filter={{
                title: "Filter issues",
                onClear: clearFilters,
                choices: [
                  {
                    title: "Owner",
                    value: owners,
                    onChange: setOwners,
                    options: PEOPLE.map(({ name }) => ({
                      value: name,
                      label: name,
                      mark: <AccountAvatar name={name} size={16} />,
                      count: countUnfinished(desk.issues, ({ owner }) => owner === name),
                    })),
                  },
                  {
                    title: "Category",
                    value: categories,
                    onChange: setCategories,
                    options: listCategories(desk.issues).map((name) => ({
                      value: name,
                      label: name,
                      count: countUnfinished(desk.issues, (issue) =>
                        issue.categories.includes(name),
                      ),
                    })),
                  },
                ],
              }}
              actions={
                <Tooltip label="Mark all read">
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    aria-label="Mark all read"
                    onClick={() => setUnread([])}
                  >
                    <ChecksIcon size={18} />
                  </ActionIcon>
                </Tooltip>
              }
            />
            <div className={classes.newLine}>
              <NewIssueLine ownerName={DEFAULT_OWNER} maxLength={255} onCreate={onCreate} />
            </div>
          </>
        }
        list={
          groups.length === 0 ? (
            <EmptyNote icon={ListChecksIcon}>Nothing here</EmptyNote>
          ) : (
            <RowList className={classes.inbox}>
              {groups.map(({ title, issues }) => (
                <Fragment key={title}>
                  {view === "open" && <DayDivider>{title}</DayDivider>}
                  {issues.map((issue) => (
                    <IssueRow
                      key={issue.number}
                      issue={issue}
                      isSelected={issue.number === openNumber}
                      isUnread={unread.includes(issue.number)}
                      onOpen={onOpen}
                      onStatus={desk.setStatus}
                    />
                  ))}
                </Fragment>
              ))}
            </RowList>
          )
        }
        pane={
          open && (
            <TicketPane
              key={open.number}
              issue={open}
              desk={desk}
              onBack={() => setOpenNumber(null)}
            />
          )
        }
      />
    </ToolHomePage>
  );
};

/** The app has no regular servicing yet, and links nothing to an issue. */
const APP_ISSUES = ISSUES.flatMap((issue) => (issue.visit ? [] : [{ ...issue, links: [] }]));

const countUnfinished = (issues: ReadonlyArray<Issue>, matches: (issue: Issue) => boolean) =>
  issues.filter((issue) => issue.status !== "DONE" && matches(issue)).length;

const listCategories = (issues: ReadonlyArray<Issue>) =>
  [...new Set(issues.flatMap(({ categories }) => categories))].toSorted();
