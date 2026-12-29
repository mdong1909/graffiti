import { useRefreshWhileVisible } from "@graffiti/client/useRefreshWhileVisible.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { ToolHomePage } from "@graffiti/shell/layouts/ToolHomePage.tsx";
import { DayDivider } from "@graffiti/ui/DayDivider";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { IssueAudience } from "@graffiti/ui/issues/IssueAudience";
import { IssuePasteDialog } from "@graffiti/ui/issues/IssuePasteDialog";
import { IssueSpeakDialog } from "@graffiti/ui/issues/IssueSpeakDialog";
import { NewIssueLine } from "@graffiti/ui/issues/NewIssueLine";
import { ProjectDialog } from "@graffiti/ui/issues/ProjectDialog";
import { ProjectMenu } from "@graffiti/ui/issues/ProjectMenu";
import { useIssueListShortcuts } from "@graffiti/ui/issues/useIssueListShortcuts";
import { ListHeader } from "@graffiti/ui/ListHeader";
import { Notice } from "@graffiti/ui/Notice";
import { RowList } from "@graffiti/ui/RowList";
import { SplitView } from "@graffiti/ui/SplitView";
import { VendorNames } from "@graffiti/ui/vendors/VendorNames";
import { ActionIcon, Button, Group, Text, Tooltip } from "@mantine/core";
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
import { OPEN_ISSUE_PARAM, OPEN_PROJECT_PARAM } from "./paths";
import { IssueMembersContext, PersonFace } from "./person-face";
import {
  MAX_COMMENT,
  MAX_ISSUE_TITLE,
  MAX_PASTE,
  MAX_PROJECT_NAME,
  MAX_ROUND_SECONDS,
} from "./schema";
import type { IssueDraft } from "./schema";
import { getSharedWith } from "./sees-issue";
import { sendRecording } from "./send-recording";
import { useIssueActions } from "./use-issue-actions";
import type { IssueMemberRow, IssueRow, ProjectRow } from "./views";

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
  projects: ReadonlyArray<ProjectRow>;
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
  projects,
  onRefresh,
}: IssueInboxProps) => {
  const actions = useIssueActions(onRefresh);
  // A contractor isn't sent the estate's people and tags to filter by, and gets no AI drafts.
  const canChange = hasPermission(useCurrentTeam().access, "issues.update");

  useRefreshWhileVisible(onRefresh);

  const [openNumber, setOpenNumber] = useLinkedId(OPEN_ISSUE_PARAM);
  const [projectId, setProjectId] = useLinkedId(OPEN_PROJECT_PARAM);
  const project = projects.find(({ id }) => id === projectId);
  const openProjects = projects.filter(({ isClosed }) => !isClosed);
  // Where a contractor's new issues go, or null for only the estate. It changes only when they pick something, so a
  // project that is added meanwhile doesn't show what they're typing to more people.
  const [audience, setAudience] = useState<string | null>((project ?? openProjects[0])?.id ?? null);
  const newIssueProjectId = canChange ? project?.id : findOpen(openProjects, audience);
  const [editing, setEditing] = useState<"new" | "open" | null>(null);
  const [view, setView] = useState<View>("open");
  const [owners, setOwners] = useState<ReadonlyArray<string>>([]);
  const [picked, setPicked] = useState<ReadonlyArray<string>>([]);

  const listed = project ? issues.filter((issue) => issue.projectId === project.id) : issues;
  const unfinished = listed.filter(({ status }) => status !== IssueStatus.DONE);
  const allUnfinished = issues.filter(({ status }) => status !== IssueStatus.DONE);
  const draftIssues = allUnfinished.map((issue) => ({
    ...issue,
    sharedWith: getSharedWith(issue),
  }));
  const unreadCount = unfinished.filter(({ isUnread }) => isUnread).length;

  const groups = groupIssues(
    listed.filter(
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
              {(canChange || projects.length > 0) && (
                <div className={classes.project}>
                  <Group justify="space-between" wrap="nowrap" gap="xs">
                    <ProjectMenu
                      label="Showing"
                      projects={projects}
                      pickedId={project?.id ?? null}
                      noneLabel="All issues"
                      onPick={(id) => {
                        onOpen(null);
                        setProjectId(id);
                        setAudience(id ?? openProjects[0]?.id ?? null);
                      }}
                      onNew={canChange ? () => setEditing("new") : undefined}
                    />
                    {canChange && project && (
                      <Button
                        variant="subtle"
                        color="gray"
                        size="compact-sm"
                        onClick={() => setEditing("open")}
                      >
                        Edit project
                      </Button>
                    )}
                  </Group>
                  {project && (
                    <Text component="div" size="xs" c="dimmed" px={8}>
                      <ProjectAudience project={project} />
                    </Text>
                  )}
                </div>
              )}
              {!project?.isClosed && (
                <div className={classes.newLine}>
                  <NewIssueLine
                    hasShortcut
                    onShow={() => onOpen(null)}
                    maxLength={MAX_ISSUE_TITLE}
                    ownerName={members.find(({ isDefaultOwner }) => isDefaultOwner)?.name}
                    onCreate={async (title) => {
                      const isCreated = await actions.create({
                        title,
                        projectId: newIssueProjectId,
                      });

                      if (isCreated) {
                        // Shows it, whatever the list was showing.
                        setView("open");
                        clearFilters();

                        if (project && newIssueProjectId !== project.id) {
                          setProjectId(null);
                        }
                      }

                      return isCreated;
                    }}
                  />
                  {!canChange && openProjects.length > 0 && (
                    <IssueAudience
                      projects={openProjects}
                      projectId={newIssueProjectId ?? null}
                      onChange={setAudience}
                    />
                  )}
                </div>
              )}
              {actions.error && !open && !isPasting && !isSpeaking && !editing && (
                <div className={classes.problem}>
                  <Notice tone="danger">{actions.error}</Notice>
                </div>
              )}
            </>
          }
          list={
            parts.length === 0 ? (
              <EmptyNote icon={ListChecksIcon}>
                {listed.length === 0 ? "No issues yet" : "Nothing here"}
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
                        project={
                          project
                            ? undefined
                            : projects.find(({ id }) => id === issue.projectId)?.name
                        }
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
                projects={projects}
                actions={actions}
                onBack={() => onOpen(null)}
              />
            )
          }
        />
      </ToolHomePage>
      {editing && (
        <ProjectDialog
          project={
            editing === "open" && project
              ? {
                  ...project,
                  issueCount: listed.length,
                }
              : null
          }
          vendors={contractorVendors}
          maxName={MAX_PROJECT_NAME}
          onSave={async ({ name, ...changes }) => {
            if (editing === "open" && project) {
              const isSaved = await actions.updateProject({
                id: project.id,
                name,
                ...changes,
              });

              return isSaved ? null : "Couldn’t save it";
            }

            const id = await actions.createProject({ name, vendorIds: changes.addVendorIds });

            if (id === null) {
              return "Couldn’t create it";
            }

            onOpen(null);
            setProjectId(id);

            return null;
          }}
          onClose={() => {
            actions.clearError();
            setEditing(null);
          }}
        />
      )}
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

/** Undefined once their vendor is off the project or it's closed, which leaves only the estate. */
const findOpen = (projects: ReadonlyArray<ProjectRow>, id: string | null) =>
  projects.find((project) => project.id === id)?.id;

const ProjectAudience = ({ project: { isClosed, vendors } }: { project: ProjectRow }) => (
  <>
    {isClosed && "Closed. "}
    {vendors.length === 0 ? (
      "No vendors on it yet"
    ) : (
      <>
        <VendorNames vendors={vendors} /> can see every issue here
      </>
    )}
  </>
);
