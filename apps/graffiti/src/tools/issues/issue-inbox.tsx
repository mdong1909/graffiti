import { useRefreshWhileVisible } from "@graffiti/client/useRefreshWhileVisible.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { ToolHomePage } from "@graffiti/shell/layouts/ToolHomePage.tsx";
import { DayDivider } from "@graffiti/ui/DayDivider";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { IssuePasteDialog } from "@graffiti/ui/issues/IssuePasteDialog";
import { IssueSpeakDialog } from "@graffiti/ui/issues/IssueSpeakDialog";
import { NewIssueLine } from "@graffiti/ui/issues/NewIssueLine";
import { useIssueListShortcuts } from "@graffiti/ui/issues/useIssueListShortcuts";
import { ListHeader } from "@graffiti/ui/ListHeader";
import { Notice } from "@graffiti/ui/Notice";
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

import { useCurrentTeam } from "../../client/team/team-provider";
import { useLinkedId } from "../../client/url/use-linked-id";
import { groupIssues } from "./group-issues";
import { IssueListRow } from "./issue-list-row";
import { IssuePane } from "./issue-pane";
import { OPEN_ISSUE_PARAM } from "./paths";
import { IssueMembersContext, PersonFace } from "./person-face";
import { MAX_COMMENT, MAX_ISSUE_TITLE, MAX_PASTE, MAX_ROUND_SECONDS } from "./schema";
import type { IssueDraft } from "./schema";
import { getSharedWith } from "./sees-issue";
import { sendRecording } from "./send-recording";
import { useIssueActions } from "./use-issue-actions";
import type { IssueMemberRow, IssueRow } from "./views";

import classes from "./issues.module.css";

type IssueInboxProps = {
  issues: ReadonlyArray<IssueRow>;
  members: ReadonlyArray<IssueMemberRow>;
  /** The estate's own list. */
  categories: ReadonlyArray<{ id: string; name: string }>;
  /** The names of the vendors there are to pick from. */
  vendorNames: ReadonlyArray<string>;
  /** The ones an issue can be shared with. */
  contractorVendors: ReadonlyArray<{ id: string; name: string }>;
  /** Reads the list again: after one is opened here, and for what other people did. */
  onRefresh: () => Promise<void>;
};

type View = "open" | "done";

/** Every issue down the left and the open one beside it. A phone shows one at a time. */
export const IssueInbox = ({
  issues,
  members,
  categories,
  vendorNames,
  contractorVendors,
  onRefresh,
}: IssueInboxProps) => {
  const actions = useIssueActions(onRefresh);
  // A contractor isn't sent the estate's people and tags to filter by, and gets no AI drafts.
  const canChange = hasPermission(useCurrentTeam().access, "issues.update");

  useRefreshWhileVisible(onRefresh);

  const [openNumber, setOpenNumber] = useLinkedId(OPEN_ISSUE_PARAM);
  const [view, setView] = useState<View>("open");
  const [owners, setOwners] = useState<ReadonlyArray<string>>([]);
  const [picked, setPicked] = useState<ReadonlyArray<string>>([]);

  const unfinished = issues.filter(({ status }) => status !== IssueStatus.DONE);
  const draftIssues = unfinished.map((issue) => ({ ...issue, sharedWith: getSharedWith(issue) }));
  const unreadCount = unfinished.filter(({ isUnread }) => isUnread).length;

  const groups = groupIssues(
    issues.filter(
      (issue) =>
        (owners.length === 0 || owners.includes(String(issue.ownerId))) &&
        (picked.length === 0 || issue.categories.some(({ id }) => picked.includes(id))),
    ),
  );
  const parts = (
    view === "done"
      ? [{ title: "Done", issues: groups.done }]
      : [
          { title: "Gone quiet", issues: groups.quiet },
          { title: "Open", issues: groups.open },
        ]
  ).filter((part) => part.issues.length > 0);

  const [isPasting, setIsPasting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const open = issues.find(({ number }) => String(number) === openNumber);

  const onOpen = (number: number | null) => {
    actions.clearError();
    setOpenNumber(number === null ? null : String(number));
  };

  const list = useIssueListShortcuts({
    numbers: parts.flatMap((part) => part.issues.map(({ number }) => number)),
    open: open?.number ?? null,
    onOpen,
  });

  const postDraft = async ({ issueId, title, text }: IssueDraft) =>
    issueId === null
      ? await actions.create({ title, description: text })
      : await actions.comment({ id: issueId, text, fileIds: [] });

  const clearFilters = () => {
    setOwners([]);
    setPicked([]);
  };

  return (
    <IssueMembersContext value={members}>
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
                    count: unreadCount,
                    countLabel: "unread",
                  },
                  { value: "done", label: "Done", icon: CheckCircleIcon },
                ]}
                view={view}
                onView={(next) => {
                  setView(next);
                  onOpen(null);
                }}
                filter={
                  canChange
                    ? {
                        title: "Filter issues",
                        onClear: clearFilters,
                        choices: [
                          {
                            title: "Owner",
                            value: owners,
                            onChange: setOwners,
                            options: members.map(({ userId, name }) => ({
                              value: String(userId),
                              label: name,
                              mark: <PersonFace userId={userId} name={name} size={16} />,
                              count: unfinished.filter(({ ownerId }) => ownerId === userId).length,
                            })),
                          },
                          {
                            title: "Tag",
                            value: picked,
                            onChange: setPicked,
                            options: categories.map(({ id, name }) => ({
                              value: id,
                              label: name,
                              count: unfinished.filter((issue) =>
                                issue.categories.some((category) => category.id === id),
                              ).length,
                            })),
                          },
                        ],
                      }
                    : undefined
                }
                actions={
                  <>
                    {canChange && (
                      <>
                        <Tooltip label="Say what’s new">
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            aria-label="Say what’s new"
                            onClick={() => {
                              actions.clearError();
                              setIsSpeaking(true);
                            }}
                          >
                            <MicrophoneIcon size={18} />
                          </ActionIcon>
                        </Tooltip>
                        <Tooltip label="Paste an email or chat">
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            aria-label="Paste an email or chat"
                            onClick={() => {
                              actions.clearError();
                              setIsPasting(true);
                            }}
                          >
                            <ClipboardTextIcon size={18} />
                          </ActionIcon>
                        </Tooltip>
                      </>
                    )}
                    <Tooltip label="Mark all read">
                      <ActionIcon
                        variant="subtle"
                        color="gray"
                        aria-label="Mark all read"
                        onClick={() => void actions.readAll()}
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
                  onShow={() => onOpen(null)}
                  maxLength={MAX_ISSUE_TITLE}
                  ownerName={members.find(({ isDefaultOwner }) => isDefaultOwner)?.name}
                  onCreate={async (title) => {
                    const isCreated = await actions.create({ title });

                    if (isCreated) {
                      // Shows it, whatever the list was showing.
                      setView("open");
                      clearFilters();
                    }

                    return isCreated;
                  }}
                />
              </div>
              {actions.error && !open && !isPasting && !isSpeaking && (
                <div className={classes.problem}>
                  <Notice tone="danger">{actions.error}</Notice>
                </div>
              )}
            </>
          }
          list={
            parts.length === 0 ? (
              <EmptyNote icon={ListChecksIcon}>
                {issues.length === 0 ? "No issues yet" : "Nothing here"}
              </EmptyNote>
            ) : (
              <RowList ref={list} className={classes.list}>
                {parts.map((part) => (
                  <Fragment key={part.title}>
                    {view === "open" && <DayDivider>{part.title}</DayDivider>}
                    {part.issues.map((issue) => (
                      <IssueListRow
                        key={issue.id}
                        issue={issue}
                        isSelected={issue === open}
                        onOpen={() => onOpen(issue.number)}
                        onStatus={(status) => void actions.setStatus(issue.id, status)}
                      />
                    ))}
                  </Fragment>
                ))}
              </RowList>
            )
          }
          pane={
            open && (
              <IssuePane
                key={open.id}
                issue={open}
                issues={issues}
                categories={categories}
                vendorNames={vendorNames}
                contractorVendors={contractorVendors}
                actions={actions}
                onBack={() => onOpen(null)}
              />
            )
          }
        />
      </ToolHomePage>
      {isPasting && (
        <IssuePasteDialog
          issues={draftIssues}
          maxPaste={MAX_PASTE}
          maxTitle={MAX_ISSUE_TITLE}
          maxText={MAX_COMMENT}
          error={actions.error}
          onDraft={actions.draft}
          onPost={postDraft}
          onClose={() => {
            actions.clearError();
            setIsPasting(false);
          }}
        />
      )}
      {isSpeaking && (
        <IssueSpeakDialog
          issues={draftIssues}
          maxSeconds={MAX_ROUND_SECONDS}
          maxTitle={MAX_ISSUE_TITLE}
          maxText={MAX_COMMENT}
          error={actions.error}
          onWrite={sendRecording}
          onDraft={actions.draft}
          onPost={postDraft}
          onClose={() => {
            actions.clearError();
            setIsSpeaking(false);
          }}
        />
      )}
    </IssueMembersContext>
  );
};
