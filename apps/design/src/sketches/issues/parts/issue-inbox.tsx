import { ToolHomePage } from "@graffiti/shell/layouts/ToolHomePage.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { DayDivider } from "@graffiti/ui/DayDivider";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListHeader } from "@graffiti/ui/ListHeader";
import { RowList } from "@graffiti/ui/RowList";
import { SplitView } from "@graffiti/ui/SplitView";
import { ActionIcon, Button, Tooltip } from "@mantine/core";
import { CheckCircleIcon, ChecksIcon, ListChecksIcon, PlusIcon } from "@phosphor-icons/react";
import { Fragment, useState } from "react";
import type { ComponentType } from "react";

import { PEOPLE } from "../../../estate/settings/people";
import { TODAY } from "../../files/parts/filed-contracts";
import { groupIssues, UNREAD_NUMBERS } from "./estate-issues";
import { useIssueDesk } from "./issue-desk";
import type { IssuePaneProps } from "./issue-parts";
import { IssueRow } from "./issue-rows";
import { countUnfinished, listCategories } from "./issues-page";
import { NewIssueLine } from "./new-issue-line";
import { NewIssuePanel } from "./new-issue-panel";
import { TicketPane } from "./pane-ticket";
import { EMPTY_DRAFT, useIssues } from "./use-issues";
import type { IssueDraft } from "./use-issues";

import classes from "./issues.module.css";

type IssueInboxProps = {
  /** The issue open at first. */
  startsAt?: number;
  /** New issues are written in a form, open at first, rather than typed over the list. */
  hasForm?: boolean;
  /** Draws the open issue. */
  pane?: ComponentType<IssuePaneProps>;
};

type View = "open" | "done";

/** Every issue down the left and the open one beside it, as in Gravity's Inbox. A phone shows one at a time. */
export const IssueInbox = ({
  startsAt,
  hasForm = false,
  pane: Pane = TicketPane,
}: IssueInboxProps) => {
  const desk = useIssues();
  const { openNumber, onOpenChange, adding, onAddingChange } = useIssueDesk(startsAt, hasForm);
  const [view, setView] = useState<View>("open");
  const [owners, setOwners] = useState<ReadonlyArray<string>>([]);
  const [categories, setCategories] = useState<ReadonlyArray<string>>([]);
  const [servicing, setServicing] = useState("shown");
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
          { title: "Regular servicing", issues: servicing === "shown" ? parts.servicing : [] },
        ]
  ).filter(({ issues }) => issues.length > 0);

  const open = desk.issues.find(({ number }) => number === openNumber);

  const clearFilters = () => {
    setOwners([]);
    setCategories([]);
    setServicing("shown");
  };

  /** Shows it too, whatever the list was showing. */
  const onCreate = (draft: IssueDraft) => {
    setView("open");
    clearFilters();

    return desk.create(draft);
  };

  const onOpen = (number: number) => {
    onOpenChange(number);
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
                onOpenChange(null);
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
                  {
                    title: "Regular servicing",
                    value: servicing,
                    initial: "shown",
                    onChange: setServicing,
                    options: [
                      { value: "shown", label: "Shown" },
                      { value: "hidden", label: "Hidden", chip: "Servicing hidden" },
                    ],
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
              {hasForm ? (
                <Button
                  fullWidth
                  leftSection={<PlusIcon size={16} />}
                  onClick={() => onAddingChange([])}
                >
                  New issue
                </Button>
              ) : (
                <NewIssueLine onCreate={(title) => onCreate({ ...EMPTY_DRAFT, title })} />
              )}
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
            <Pane
              key={open.number}
              issue={open}
              desk={desk}
              onFoundProblem={() => onAddingChange(open.visit?.items ?? [])}
              onBack={() => onOpenChange(null)}
            />
          )
        }
      />

      {adding && (
        <NewIssuePanel
          equipment={adding}
          onClose={() => onAddingChange(null)}
          onCreate={(draft) => {
            onOpenChange(onCreate(draft));
            onAddingChange(null);
          }}
        />
      )}
    </ToolHomePage>
  );
};
