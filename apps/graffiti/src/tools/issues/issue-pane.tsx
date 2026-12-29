import { useHydrated } from "@graffiti/client/useHydrated.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { PaneHeader } from "@graffiti/shell/PaneHeader.tsx";
import { Badge } from "@graffiti/ui/Badge";
import { CopyButton } from "@graffiti/ui/CopyButton";
import { IssueCategoryPicker } from "@graffiti/ui/issues/IssueCategoryPicker";
import { IssueDueMenu } from "@graffiti/ui/issues/IssueDueMenu";
import { IssueLinks } from "@graffiti/ui/issues/IssueLinks";
import { IssueMentions } from "@graffiti/ui/issues/IssueMentions";
import { IssueOwnerMenu } from "@graffiti/ui/issues/IssueOwnerMenu";
import { IssueShareDialog, IssueSharing } from "@graffiti/ui/issues/IssueSharing";
import { IssueStatusPicker } from "@graffiti/ui/issues/IssueStatusPicker";
import { IssueTicket } from "@graffiti/ui/issues/IssueTicket";
import { FOLLOW_ISSUE, CLOSE_ISSUE } from "@graffiti/ui/issues/shortcuts";
import { PromptSuspense } from "@graffiti/ui/loading/PromptSuspense";
import { SkeletonLines } from "@graffiti/ui/loading/Skeletons";
import { Notice } from "@graffiti/ui/Notice";
import { OverlapStack } from "@graffiti/ui/OverlapStack";
import { MentionedText } from "@graffiti/ui/people/MentionedText";
import { Section } from "@graffiti/ui/Section";
import { ShortcutPress } from "@graffiti/ui/ShortcutPress";
import { ShortcutTooltip } from "@graffiti/ui/ShortcutTooltip";
import { VendorsPicker } from "@graffiti/ui/vendors/VendorsPicker";
import { ActionIcon, Button, Group, Text } from "@mantine/core";
import { ArrowLeftIcon, LinkSimpleIcon, ListChecksIcon } from "@phosphor-icons/react";
import { Suspense, use, useEffect, useEffectEvent, useRef, useState } from "react";

import { useSession } from "../../client/auth/session";
import { useReadWhileOpen } from "../../client/notifications/notifications-provider";
import { useCurrentTeam } from "../../client/team/team-provider";
import { toHref } from "../../client/url/href";
import { formatVendorPath } from "../vendors/paths";
import { IssueComposer } from "./issue-composer";
import { IssueFiles } from "./issue-files";
import { IssueLinkPicker } from "./issue-link-picker";
import { getIssueLinks } from "./issue-links";
import { IssueTimeline } from "./issue-timeline";
import { formatIssuePath } from "./paths";
import { IssueMembersContext, PersonFace } from "./person-face";
import { ReferredIssuesContext } from "./referred-issues";
import { MAX_ISSUE_TITLE } from "./schema";
import { getSharedWith, seesIssue } from "./sees-issue";
import type { IssueActions } from "./use-issue-actions";
import { useIssueActivity } from "./use-issue-activity";
import { useTaggablePeople } from "./use-taggable-people";
import type { IssueRow } from "./views";

import classes from "./issues.module.css";

type IssuePaneProps = {
  issue: IssueRow;
  /** All the viewer sees, for the ones its words name. */
  issues: ReadonlyArray<IssueRow>;
  /** The estate's own list. */
  categories: ReadonlyArray<{ id: string; name: string }>;
  /** The names of the vendors there are to pick from. */
  vendorNames: ReadonlyArray<string>;
  /** The ones it can be shared with. */
  contractorVendors: ReadonlyArray<{ id: string; name: string }>;
  actions: IssueActions;
  /** Back to the list, where there's no room for both. */
  onBack: () => void;
};

/** One issue with its facts down the side, over the text where there's no room. */
export const IssuePane = ({
  issue,
  issues,
  categories,
  vendorNames,
  contractorVendors,
  actions,
  onBack,
}: IssuePaneProps) => {
  const { id, number, title, description, dueOn, isUnread, updatedAt } = issue;

  const [isLinking, setIsLinking] = useState(false);
  const people = useTaggablePeople(issue);
  const others = issues.flatMap((each) => (each.number === number ? [] : toReferred(each)));
  // A contractor changes only its status, and needn't be told that they can see it.
  const canChange = hasPermission(useCurrentTeam().access, "issues.update");
  const sharedWith = canChange ? getSharedWith(issue) : [];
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
    // The next update can arrive before React has drawn the issue as read, so `isUnread` alone may never change.
  }, [isUnread, updatedAt]);

  return (
    <ReferredIssuesContext value={others}>
      <IssueTicket
        title={title}
        edit={
          canChange
            ? {
                description,
                maxTitle: MAX_ISSUE_TITLE,
                issues: others,
                onSave: (changes) => actions.update({ id, ...changes }),
              }
            : undefined
        }
        header={
          <PaneHeader
            icon={ListChecksIcon}
            color="indigo"
            title={`#${number}`}
            actions={
              <Group gap="xs">
                <FollowButton issue={issue} actions={actions} />
                <CopyButton
                  icon={LinkSimpleIcon}
                  label="Copy issue link"
                  value={() => new URL(formatIssuePath(number), window.location.origin).href}
                />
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
          ...(canChange
            ? [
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
                  label: "Tags",
                  isPlain: true,
                  value: (
                    <IssueCategoryPicker
                      hasShortcut
                      fields={[title, description]}
                      picked={issue.categories}
                      categories={categories}
                      onChange={(categoryIds) =>
                        void actions.update(
                          { id, categoryIds },
                          {
                            categories: categories.filter((each) => categoryIds.includes(each.id)),
                          },
                        )
                      }
                    />
                  ),
                },
                {
                  label: "Vendors",
                  isPlain: true,
                  value: (
                    <VendorsPicker
                      picked={issue.vendors}
                      vendors={vendorNames}
                      getHref={formatVendorPath}
                      onAdd={async (vendor) =>
                        (await actions.addVendor(id, vendor)) ? null : "Couldn’t add it"
                      }
                      onRemove={(vendorId) => void actions.removeVendor(id, vendorId)}
                    />
                  ),
                },
                {
                  label: "Shared with",
                  isPlain: true,
                  value: (sharedWith.length > 0 || contractorVendors.length > 0) && (
                    <SharingFact issue={issue} vendors={contractorVendors} actions={actions} />
                  ),
                },
              ]
            : getReadOnlyFacts(issue)),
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
            onLink={canChange ? () => setIsLinking(true) : undefined}
            canDictate={canChange}
            people={people}
            sharedWith={sharedWith}
            onSend={async (text, fileIds) => await actions.comment({ id, text, fileIds })}
          />
        }
      >
        {!canChange && description !== "" && (
          <Text size="sm" className={classes.description}>
            <MentionedText text={description} people={[]} issues={others} />
          </Text>
        )}
        {actions.error && <Notice tone="danger">{actions.error}</Notice>}
        {issue.quietDays !== null && (
          <Notice tone="warning">
            {`No update for ${issue.quietDays} days. Say where it stands, even if nothing has changed.`}
          </Notice>
        )}
        {isHydrated ? (
          <PromptSuspense fallback={<ActivitySkeleton />}>
            <IssueActivity
              id={id}
              isDone={issue.status === IssueStatus.DONE}
              canChange={canChange}
              people={people}
              actions={actions}
            />
          </PromptSuspense>
        ) : (
          <ActivitySkeleton />
        )}
        {isLinking && (
          <IssueLinkPicker
            issueId={id}
            sharedWith={sharedWith}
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
    </ReferredIssuesContext>
  );
};

const toReferred = ({ number, title }: Pick<IssueRow, "number" | "title">) => ({
  number,
  title,
  href: toHref(formatIssuePath(number)),
});

/** For someone who can't change them. */
const getReadOnlyFacts = ({ ownerId, ownerName, dueOn, isOverdue, categories }: IssueRow) => [
  {
    label: "Owner",
    isPlain: true,
    value: (
      <Group gap={6} wrap="nowrap">
        <PersonFace userId={ownerId} name={ownerName} size={20} />
        <Text size="sm">{ownerName}</Text>
      </Group>
    ),
  },
  {
    label: "Due",
    isPlain: true,
    value: dueOn && (
      <Text size="sm" c={isOverdue ? "red" : undefined}>
        {formatDay(dueOn)}
      </Text>
    ),
  },
  {
    label: "Tags",
    isPlain: true,
    value: categories.length > 0 && (
      <Group gap={6}>
        {categories.map(({ id, name }) => (
          <Badge key={id}>{name}</Badge>
        ))}
      </Group>
    ),
  },
];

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
      people={members
        .filter((member) => seesIssue(member, issue))
        .map(({ userId, name, vendorName }) =>
          toPerson(userId, vendorName ? `${name} (${vendorName})` : name),
        )}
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

type SharingFactProps = Pick<IssuePaneProps, "issue" | "actions"> & {
  vendors: IssuePaneProps["contractorVendors"];
};

const SharingFact = ({ issue: { id, vendors: named }, vendors, actions }: SharingFactProps) => {
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);

  return (
    <>
      <IssueSharing
        shared={named.filter(({ isShared }) => isShared)}
        vendors={vendors}
        onShare={setPicked}
        onStop={async (vendorId) =>
          (await actions.stopSharing(id, vendorId)) ? null : "Couldn’t stop sharing it"
        }
      />
      {picked && (
        <Suspense>
          <ShareDialog
            issueId={id}
            vendor={picked}
            actions={actions}
            onClose={() => setPicked(null)}
          />
        </Suspense>
      )}
    </>
  );
};

type ShareDialogProps = Pick<IssuePaneProps, "actions"> & {
  issueId: string;
  vendor: { id: string; name: string };
  onClose: () => void;
};

const ShareDialog = ({ issueId, vendor, actions, onClose }: ShareDialogProps) => {
  const activity = useIssueActivity(issueId);

  return (
    activity && (
      <IssueShareDialog
        vendorName={vendor.name}
        fileNames={activity.files.flatMap(({ name, isBid }) => (isBid ? [] : name))}
        commentCount={
          activity.entries.filter(({ kind, deletedBy }) => kind === "comment" && deletedBy === null)
            .length
        }
        onShare={async () =>
          (await actions.share(issueId, vendor.id)) ? null : "Couldn’t share it"
        }
        onClose={onClose}
      />
    )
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
  /** Can take what is attached off again. */
  canChange: boolean;
  people: ReturnType<typeof useTaggablePeople>;
  actions: IssueActions;
};

/**
 * What it links, its files, and what was said and done. The viewer's own new entry comes into view; someone else's
 * doesn't, since it would move the page as they read.
 */
const IssueActivity = ({ id, isDone, canChange, people, actions }: IssueActivityProps) => {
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
      {(links.length > 0 || files.length > 0) && (
        <Section title="Attachments">
          {links.length > 0 && (
            <IssueLinks
              links={links}
              onUnlink={
                canChange
                  ? (link) =>
                      void (link.kind === "tender"
                        ? actions.removeTender(id, link.id)
                        : actions.removeFile(id, link.id))
                  : undefined
              }
            />
          )}
          {files.length > 0 && (
            <IssueFiles
              files={files}
              isSmall
              onRemove={canChange ? (file) => void actions.removeFile(id, file.id) : undefined}
            />
          )}
        </Section>
      )}
      {activity.mentionedIn.length > 0 && (
        <Section title="Mentioned in">
          <IssueMentions
            issues={activity.mentionedIn.map((mention) => ({
              ...toReferred(mention),
              status: mention.status,
            }))}
          />
        </Section>
      )}
      <Section title="Activity">
        <div>
          <div ref={latest} className={classes.latest} />
          <IssueTimeline entries={activity.entries} people={people} actions={actions} />
        </div>
      </Section>
    </>
  );
};
