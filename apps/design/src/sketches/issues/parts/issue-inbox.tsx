import { ToolHomePage } from "@graffiti/shell/layouts/ToolHomePage.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { DayDivider } from "@graffiti/ui/DayDivider";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import type { IssueUpdateDraft } from "@graffiti/ui/issues/IssueDraftsDialog";
import { IssuePasteDialog } from "@graffiti/ui/issues/IssuePasteDialog";
import { IssueSpeakDialog } from "@graffiti/ui/issues/IssueSpeakDialog";
import { NewIssueLine } from "@graffiti/ui/issues/NewIssueLine";
import { useIssueListShortcuts } from "@graffiti/ui/issues/useIssueListShortcuts";
import { ListHeader } from "@graffiti/ui/ListHeader";
import { RowList } from "@graffiti/ui/RowList";
import { SplitView } from "@graffiti/ui/SplitView";
import { ActionIcon, Tooltip } from "@mantine/core";
import {
  CheckCircleIcon,
  ChecksIcon,
  ClipboardTextIcon,
  ListChecksIcon,
  MicrophoneIcon,
} from "@phosphor-icons/react";
import { Fragment, useState } from "react";

import { recordMadeUp, writeMadeUp } from "../../../estate/made-up-microphone";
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

  const [isPasting, setIsPasting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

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

  const unfinished = desk.issues.filter(({ status }) => status !== "DONE");
  const open = desk.issues.find(({ number }) => number === openNumber);

  const choices = unfinished.map(({ number, title }) => ({ id: String(number), number, title }));

  const postDraft = async ({ issueId, title, text }: IssueUpdateDraft) => {
    if (issueId === null) {
      desk.create({ ...EMPTY_DRAFT, title, description: text });
    } else {
      desk.comment(Number(issueId), text, []);
    }

    return await Promise.resolve(true);
  };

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

  const list = useIssueListShortcuts({
    numbers: groups.flatMap(({ issues }) => issues.map(({ number }) => number)),
    open: openNumber,
    onOpen: (number) => {
      if (number === null) {
        setOpenNumber(null);
      } else {
        onOpen(number);
      }
    },
  });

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
                <>
                  <Tooltip label="Say what’s new">
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      aria-label="Say what’s new"
                      onClick={() => setIsSpeaking(true)}
                    >
                      <MicrophoneIcon size={18} />
                    </ActionIcon>
                  </Tooltip>
                  <Tooltip label="Paste an email or chat">
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      aria-label="Paste an email or chat"
                      onClick={() => setIsPasting(true)}
                    >
                      <ClipboardTextIcon size={18} />
                    </ActionIcon>
                  </Tooltip>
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
                </>
              }
            />
            <div className={classes.newLine}>
              <NewIssueLine
                hasShortcut
                onShow={() => setOpenNumber(null)}
                ownerName={DEFAULT_OWNER}
                maxLength={255}
                onCreate={onCreate}
              />
            </div>
          </>
        }
        list={
          groups.length === 0 ? (
            <EmptyNote icon={ListChecksIcon}>Nothing here</EmptyNote>
          ) : (
            <RowList ref={list} className={classes.inbox}>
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
      {isPasting && (
        <IssuePasteDialog
          issues={choices}
          maxPaste={20_000}
          maxTitle={255}
          maxText={5000}
          error={null}
          onDraft={async () => await Promise.resolve(draftFor(unfinished))}
          onPost={postDraft}
          onClose={() => setIsPasting(false)}
        />
      )}
      {isSpeaking && (
        <IssueSpeakDialog
          issues={choices}
          maxSeconds={300}
          maxTitle={255}
          maxText={5000}
          error={null}
          record={recordMadeUp}
          onWrite={async () => await writeMadeUp(HEARD)}
          onDraft={async () => await Promise.resolve(SPOKEN_DRAFTS)}
          onPost={postDraft}
          onClose={() => setIsSpeaking(false)}
        />
      )}
    </ToolHomePage>
  );
};

/** The app has no regular servicing yet. */
const APP_ISSUES = ISSUES.filter(({ visit }) => !visit);

/** No AI reads the paste here, so every one gets the same drafts. */
const draftFor = (issues: ReadonlyArray<Issue>) => [
  ...issues.slice(0, 1).map(({ number }) => ({
    issueId: String(number),
    title: "",
    text: "The vendor can come on Tuesday morning and will send the price first.",
  })),
  {
    issueId: null,
    title: "Repair the playground swing",
    text: "A resident says a chain has come off.",
  },
];

const HEARD =
  "Okay, Block C stairs, the leak is still there, the plumber is coming Thursday and he quoted three hundred and eighty dollars. The drop-off lights, two more went out, so it’s five now. And the gate by the bicycle racks doesn’t lock, someone needs to look at it.";

const SPOKEN_DRAFTS: ReadonlyArray<IssueUpdateDraft> = [
  {
    issueId: "45",
    title: "",
    text: "Still leaking. The plumber is coming on Thursday and quoted $380.",
  },
  {
    issueId: "46",
    title: "",
    text: "Two more lights went out, so five are out now.",
  },
  {
    issueId: null,
    title: "Repair the lock on the bicycle rack gate",
    text: "The gate by the bicycle racks doesn’t lock.",
  },
];

const countUnfinished = (issues: ReadonlyArray<Issue>, matches: (issue: Issue) => boolean) =>
  issues.filter((issue) => issue.status !== "DONE" && matches(issue)).length;

const listCategories = (issues: ReadonlyArray<Issue>) =>
  [...new Set(issues.flatMap(({ categories }) => categories))].toSorted();
