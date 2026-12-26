import { useHydrated } from "@graffiti/client/useHydrated.ts";
import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { PaneHeader } from "@graffiti/shell/PaneHeader.tsx";
import { IssueCategoryPicker } from "@graffiti/ui/issues/IssueCategoryPicker";
import { IssueDueMenu } from "@graffiti/ui/issues/IssueDueMenu";
import { IssueLinks } from "@graffiti/ui/issues/IssueLinks";
import { IssueOwnerMenu } from "@graffiti/ui/issues/IssueOwnerMenu";
import { IssueStatusPicker } from "@graffiti/ui/issues/IssueStatusPicker";
import { IssueTicket } from "@graffiti/ui/issues/IssueTicket";
import { EDIT_ISSUE, FOLLOW_ISSUE, CLOSE_ISSUE } from "@graffiti/ui/issues/shortcuts";
import { SkeletonLines } from "@graffiti/ui/loading/Skeletons";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { OverlapStack } from "@graffiti/ui/OverlapStack";
import { Section } from "@graffiti/ui/Section";
import { ShortcutPress } from "@graffiti/ui/ShortcutPress";
import { ShortcutTooltip } from "@graffiti/ui/ShortcutTooltip";
import {
  ActionIcon,
  Button,
  Group,
  Stack,
  Text,
  Textarea,
  TextInput,
  Tooltip,
} from "@mantine/core";
import {
  ArrowLeftIcon,
  LinkSimpleIcon,
  ListChecksIcon,
  PencilSimpleIcon,
} from "@phosphor-icons/react";
import { Suspense, use, useEffect, useEffectEvent, useRef, useState } from "react";

import { useSession } from "../../client/auth/session";
import { useReadWhileOpen } from "../../client/notifications/notifications-provider";
import { IssueComposer } from "./issue-composer";
import { IssueFiles } from "./issue-files";
import { IssueLinkPicker } from "./issue-link-picker";
import { getIssueLinks } from "./issue-links";
import { IssueTimeline } from "./issue-timeline";
import { IssueMembersContext, PersonFace } from "./person-face";
import { MAX_ISSUE_TITLE } from "./schema";
import type { IssueActions } from "./use-issue-actions";
import { useIssueActivity } from "./use-issue-activity";
import { useTaggablePeople } from "./use-taggable-people";
import type { IssueRow } from "./views";

import classes from "./issues.module.css";

type IssuePaneProps = {
  issue: IssueRow;
  /** The estate's own list. */
  categories: ReadonlyArray<{ id: string; name: string }>;
  actions: IssueActions;
  /** Back to the list, where there's no room for both. */
  onBack: () => void;
};

/** One issue with its facts down the side, over the text where there's no room. */
export const IssuePane = ({ issue, categories, actions, onBack }: IssuePaneProps) => {
  const { id, number, title, description, dueOn, isUnread } = issue;
  const [isEditing, setIsEditing] = useState(false);
  const [isLinking, setIsLinking] = useState(false);
  const people = useTaggablePeople();
  // The server sends the list alone, and a request it didn't answer fails while the page hydrates.
  const isHydrated = useHydrated();

  useReadWhileOpen(`issue:${id}`);

  const isOpening = useRef(true);
  const onSeen = useEffectEvent(() => void actions.read(id, { withActivity: !isOpening.current }));

  useEffect(() => {
    if (isUnread) {
      onSeen();
    }

    isOpening.current = false;
  }, [isUnread]);

  return (
    <IssueTicket
      title={title}
      header={
        <PaneHeader
          icon={ListChecksIcon}
          color="indigo"
          title={`#${number}`}
          actions={
            <Group gap="xs">
              <FollowButton issue={issue} actions={actions} />
              <Tooltip label="Link a tender or file">
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label="Link a tender or file"
                  onClick={() => setIsLinking(true)}
                >
                  <LinkSimpleIcon size={18} />
                </ActionIcon>
              </Tooltip>
              <ShortcutPress shortcut={EDIT_ISSUE} position="bottom">
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label="Edit the title and description"
                  onClick={() => setIsEditing(true)}
                >
                  <PencilSimpleIcon size={18} />
                </ActionIcon>
              </ShortcutPress>
            </Group>
          }
          back={
            <ShortcutTooltip shortcut={CLOSE_ISSUE} position="bottom">
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label="Back to Issues"
                onClick={onBack}
              >
                <ArrowLeftIcon size={18} />
              </ActionIcon>
            </ShortcutTooltip>
          }
        />
      }
      facts={[
        {
          label: "Status",
          value: (
            <IssueStatusPicker
              hasShortcut
              status={issue.status}
              onChange={(status) => void actions.setStatus(id, status)}
            />
          ),
        },
        { label: "Owner", value: <OwnerFact issue={issue} actions={actions} /> },
        {
          label: "Due",
          value: (issue.status !== IssueStatus.DONE || dueOn) && (
            <IssueDueMenu
              hasShortcut
              dueOn={dueOn}
              label={dueOn && formatDay(dueOn)}
              isOverdue={issue.isOverdue}
              onChange={(next) => void actions.update({ id, dueOn: next }, { dueOn: next })}
            />
          ),
        },
        {
          label: "Categories",
          isPlain: true,
          value: (
            <IssueCategoryPicker
              hasShortcut
              picked={issue.categories}
              categories={categories}
              onChange={(categoryIds) =>
                void actions.update(
                  { id, categoryIds },
                  { categories: categories.filter((each) => categoryIds.includes(each.id)) },
                )
              }
            />
          ),
        },
        {
          label: "Followers",
          isPlain: true,
          value: issue.followers.length > 0 && (
            <OverlapStack
              size={24}
              items={issue.followers.map(({ userId, name }) => ({
                key: String(userId),
                name,
                mark: <PersonFace userId={userId} name={name} size={24} isAlone />,
              }))}
            />
          ),
        },
      ]}
      foot={
        <IssueComposer
          people={people}
          onSend={async (text, fileIds) => await actions.comment({ id, text, fileIds })}
        />
      }
    >
      {actions.error && <Notice tone="danger">{actions.error}</Notice>}
      {issue.quietDays !== null && (
        <Notice tone="warning">
          {`No update for ${issue.quietDays} days. Say where it stands, even if nothing has changed.`}
        </Notice>
      )}
      {isEditing ? (
        <EditIssue issue={issue} actions={actions} onClose={() => setIsEditing(false)} />
      ) : (
        description !== "" && (
          <Text size="sm" className={classes.description}>
            {description}
          </Text>
        )
      )}
      {isHydrated ? (
        <Suspense fallback={<ActivitySkeleton />}>
          <IssueActivity id={id} isDone={issue.status === IssueStatus.DONE} actions={actions} />
        </Suspense>
      ) : (
        <ActivitySkeleton />
      )}
      {isLinking && (
        <IssueLinkPicker
          issueId={id}
          onPick={(choice) => {
            setIsLinking(false);
            void (choice.kind === "tender"
              ? actions.addTender(id, choice.id)
              : actions.addFile(id, choice.id));
          }}
          onClose={() => setIsLinking(false)}
        />
      )}
    </IssueTicket>
  );
};

/** The owner hears about it anyway. */
const FollowButton = ({ issue, actions }: Pick<IssuePaneProps, "issue" | "actions">) => {
  const { user } = useSession();
  const isFollowing = issue.followers.some(({ userId }) => userId === user.id);

  return (
    issue.ownerId !== user.id && (
      <ShortcutPress shortcut={FOLLOW_ISSUE} position="bottom">
        <Button
          size="compact-sm"
          variant="default"
          onClick={() => void actions.follow(issue.id, !isFollowing)}
        >
          {isFollowing ? "Unfollow" : "Follow"}
        </Button>
      </ShortcutPress>
    )
  );
};

const OwnerFact = ({ issue, actions }: Pick<IssuePaneProps, "issue" | "actions">) => {
  const { user } = useSession();
  const members = use(IssueMembersContext);

  return (
    <IssueOwnerMenu
      hasShortcut
      owner={toPerson(issue.ownerId, issue.ownerName)}
      people={members.map(({ userId, name }) => toPerson(userId, name))}
      viewerId={String(user.id)}
      onChange={(id) => {
        const owner = members.find(({ userId }) => String(userId) === id);

        if (owner) {
          void actions.setOwner(issue.id, owner);
        }
      }}
    />
  );
};

const toPerson = (userId: number, name: string) => ({
  id: String(userId),
  name,
  face: <PersonFace userId={userId} name={name} size={20} />,
});

const ActivitySkeleton = () => (
  <Section title="Activity">
    <SkeletonLines lines={4} />
  </Section>
);

type IssueActivityProps = {
  id: string;
  isDone: boolean;
  actions: IssueActions;
};

/**
 * What it links, its files, and what was said and done. The viewer's own new entry comes into view; someone else's
 * doesn't, since it would move the page as they read.
 */
const IssueActivity = ({ id, isDone, actions }: IssueActivityProps) => {
  const activity = useIssueActivity(id);
  const { user } = useSession();
  const ownCount = activity?.entries.filter(({ byId }) => byId === user.id).length ?? 0;
  const latest = useRef<HTMLDivElement>(null);
  const shownCount = useRef(ownCount);

  useEffect(() => {
    if (ownCount > shownCount.current) {
      latest.current?.scrollIntoView({ block: "nearest" });
    }

    shownCount.current = ownCount;
  }, [ownCount]);

  if (!activity) {
    return null;
  }

  const links = getIssueLinks(activity, isDone);
  const files = activity.files.filter(
    (file) => !activity.contracts.some(({ id }) => id === file.id),
  );

  return (
    <>
      {links.length > 0 && (
        <IssueLinks
          links={links}
          onUnlink={(link) =>
            void (link.kind === "tender"
              ? actions.removeTender(id, link.id)
              : actions.removeFile(id, link.id))
          }
        />
      )}
      {files.length > 0 && (
        <Section title="Files">
          <IssueFiles
            files={files}
            isSmall
            onRemove={(file) => void actions.removeFile(id, file.id)}
          />
        </Section>
      )}
      <Section title="Activity">
        <div>
          <div ref={latest} className={classes.latest} />
          <IssueTimeline entries={activity.entries} actions={actions} />
        </div>
      </Section>
    </>
  );
};

type EditIssueProps = Pick<IssuePaneProps, "issue" | "actions"> & {
  onClose: () => void;
};

const EditIssue = ({ issue, actions, onClose }: EditIssueProps) => {
  const [title, setTitle] = useState(issue.title);
  const [description, setDescription] = useState(issue.description);
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    setIsSaving(true);

    if (await actions.update({ id: issue.id, title, description })) {
      onClose();
    }

    setIsSaving(false);
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Stack gap="xs">
        <TextInput
          label="Title"
          required
          autoFocus
          maxLength={MAX_ISSUE_TITLE}
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
        />
        <Textarea
          label="Description"
          autosize
          minRows={3}
          maxLength={5000}
          value={description}
          onChange={(event) => setDescription(event.currentTarget.value)}
        />
        <Group gap={6}>
          <LoadingButton
            type="submit"
            size="xs"
            loading={isSaving}
            loadingLabel="Saving…"
            disabled={title.trim() === ""}
          >
            Save
          </LoadingButton>
          <Button size="xs" variant="default" onClick={onClose}>
            Cancel
          </Button>
        </Group>
      </Stack>
    </form>
  );
};
