import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { Action } from "@graffiti/ui/actions";
import { ActionsButton } from "@graffiti/ui/ActionsButton";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { MessageEventLine } from "@graffiti/ui/MessageEventLine";
import { MessageRow } from "@graffiti/ui/MessageRow";
import { MessageStack } from "@graffiti/ui/MessageStack";
import { MentionedText } from "@graffiti/ui/people/MentionedText";
import { MentionTextarea } from "@graffiti/ui/people/MentionTextarea";
import type { TaggablePerson } from "@graffiti/ui/people/MentionTextarea";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { VendorByline } from "@graffiti/ui/vendors/VendorNames";
import { Button, Group, Stack, Text } from "@mantine/core";
import {
  CheckCircleIcon,
  CircleHalfIcon,
  CircleIcon,
  ClockCounterClockwiseIcon,
  DotOutlineIcon,
  EraserIcon,
  EyeSlashIcon,
  GavelIcon,
  PaperclipIcon,
  PencilSimpleIcon,
  PlusIcon,
  ShareNetworkIcon,
  SignatureIcon,
  TrashIcon,
  UserIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { use, useState } from "react";

import { useSession } from "../../client/auth/session";
import { useCurrentTeam } from "../../client/team/team-provider";
import { IssueFiles } from "./issue-files";
import { IssueMembersContext, PersonFace } from "./person-face";
import { ReferredIssuesContext } from "./referred-issues";
import { MAX_COMMENT } from "./schema";
import type { IssueActions } from "./use-issue-actions";
import type { IssueEntryRow } from "./views";

import classes from "./issues.module.css";

type IssueTimelineProps = {
  /** The latest first. */
  entries: ReadonlyArray<IssueEntryRow>;
  /** Whoever an edited comment can tag. */
  people: ReadonlyArray<TaggablePerson>;
  actions: IssueActions;
};

/** What people said and what happened, in one order. */
export const IssueTimeline = ({ entries, people, actions }: IssueTimelineProps) => {
  const canErase = hasPermission(useCurrentTeam().access, "issues.erase");

  return (
    <MessageStack>
      {entries.map((entry) => {
        if (entry.kind !== "comment") {
          return <EventEntry key={entry.id} entry={entry} />;
        }

        return entry.deletedBy === null ? (
          <CommentEntry
            key={entry.id}
            entry={entry}
            people={people}
            canErase={canErase}
            actions={actions}
          />
        ) : (
          <DeletedEntry key={entry.id} entry={entry} canErase={canErase} actions={actions} />
        );
      })}
    </MessageStack>
  );
};

const EventEntry = ({ entry }: { entry: IssueEntryRow }) => {
  const Glyph = EVENT_ICONS[entry.kind] ?? DotOutlineIcon;

  return (
    <MessageEventLine size={28} mark={<Glyph size={14} />}>
      {entry.text} · <RelativeTime at={entry.at} sentence />
    </MessageEventLine>
  );
};

type DeletedEntryProps = {
  entry: IssueEntryRow;
  canErase: boolean;
  actions: IssueActions;
};

type CommentEntryProps = DeletedEntryProps & Pick<IssueTimelineProps, "people">;

const CommentEntry = ({ entry, people, canErase, actions }: CommentEntryProps) => {
  const { user } = useSession();
  const members = use(IssueMembersContext);
  const issues = use(ReferredIssuesContext);
  const [isEditing, setIsEditing] = useState(false);
  const { id, byId, by, byVendor, at, text, isEdited, files } = entry;
  const isOwn = byId === user.id;

  const getActions = (): Array<Action> => [
    ...(isOwn
      ? [
          {
            label: "Edit",
            icon: PencilSimpleIcon,
            group: "primary",
            onSelect: () => setIsEditing(true),
          } as const,
        ]
      : []),
    {
      label: "Delete",
      icon: TrashIcon,
      group: "destructive",
      confirm: {
        title: "Delete this comment?",
        body: "A line stays here saying that you deleted one. An admin can still read it.",
        action: "Delete",
        loadingLabel: "Deleting…",
        onConfirm: async () => {
          await actions.deleteComment(id);
        },
      },
    },
  ];

  return (
    <MessageRow
      author={by}
      mark={<PersonFace userId={byId} name={by} />}
      meta={
        <>
          {byVendor && (
            <>
              <VendorByline name={byVendor} />
              {" · "}
            </>
          )}
          <RelativeTime at={at} />
          {isEdited && " · Edited"}
        </>
      }
      actions={
        (isOwn || canErase) && (
          <ActionsButton size="sm" label={`More for ${by}’s comment`} actions={getActions} />
        )
      }
    >
      {isEditing ? (
        <EditComment
          text={text}
          people={people}
          onSave={async (edited) => {
            if (await actions.editComment({ commentId: id, text: edited })) {
              setIsEditing(false);
            }
          }}
          onCancel={() => setIsEditing(false)}
        />
      ) : (
        <Stack gap={6}>
          {text !== "" && (
            <Text size="sm" className={classes.description}>
              <MentionedText text={text} people={[...members, ...people, user]} issues={issues} />
            </Text>
          )}
          <EarlierTexts texts={entry.earlierTexts} />
          {files.length > 0 && <IssueFiles files={files} />}
        </Stack>
      )}
    </MessageRow>
  );
};

/** That there was one. An admin can read it, and erase it for good. */
const DeletedEntry = ({ entry, canErase, actions }: DeletedEntryProps) => {
  const { id, at, by, text, deletedBy, isErased, earlierTexts } = entry;

  const what =
    deletedBy === by ? `${by} deleted a comment` : `${deletedBy} deleted ${by}’s comment`;

  return (
    <MessageEventLine size={28} mark={<TrashIcon size={14} />}>
      <Stack gap={6} align="flex-start">
        <span>
          {isErased ? `${what}, and its words are erased` : what} ·{" "}
          <RelativeTime at={at} sentence />
        </span>
        {canErase && !isErased && (
          <>
            {text !== "" && (
              <Text size="sm" c="dimmed" className={classes.description}>
                {`Only admins see this: “${text}”`}
              </Text>
            )}
            <EarlierTexts texts={earlierTexts} />
            <ActionsButton
              size="sm"
              label={`More for ${by}’s deleted comment`}
              actions={() => [
                {
                  label: "Erase its words",
                  icon: EraserIcon,
                  group: "destructive",
                  confirm: {
                    title: "Erase this comment’s words?",
                    body: "For when it says something personal that shouldn’t be kept. Nobody can read them again, admins included.",
                    action: "Erase",
                    loadingLabel: "Erasing…",
                    onConfirm: async () => {
                      await actions.eraseComment(id);
                    },
                  },
                },
              ]}
            />
          </>
        )}
      </Stack>
    </MessageEventLine>
  );
};

/** What it said before, which only an admin is sent. */
const EarlierTexts = ({ texts }: { texts: ReadonlyArray<string> }) =>
  texts.length > 0 && (
    <Text component="details" size="xs" c="dimmed">
      <summary>What it said before</summary>
      {texts.map((text, index) => (
        <Text key={index} size="xs" mt={4} className={classes.description}>
          {text}
        </Text>
      ))}
    </Text>
  );

type EditCommentProps = Pick<IssueTimelineProps, "people"> & {
  text: string;
  onSave: (text: string) => Promise<void>;
  onCancel: () => void;
};

const EditComment = ({ text, people, onSave, onCancel }: EditCommentProps) => {
  const [edited, setEdited] = useState(text);
  const issues = use(ReferredIssuesContext);
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    setIsSaving(true);
    await onSave(edited.trim());
    setIsSaving(false);
  };

  return (
    <Stack gap={6}>
      <MentionTextarea
        aria-label="Your comment"
        autosize
        autoFocus
        maxLength={MAX_COMMENT}
        people={people}
        issues={issues}
        value={edited}
        onChange={setEdited}
      />
      <Group gap={6}>
        <LoadingButton
          size="compact-sm"
          loading={isSaving}
          loadingLabel="Saving…"
          disabled={edited.trim() === ""}
          onClick={() => void save()}
        >
          Save
        </LoadingButton>
        <Button size="compact-sm" variant="default" onClick={onCancel}>
          Cancel
        </Button>
      </Group>
    </Stack>
  );
};

const EVENT_ICONS: Readonly<Record<string, Icon>> = {
  "issues.opened": PlusIcon,
  "issues.started": CircleHalfIcon,
  "issues.paused": CircleIcon,
  "issues.finished": CheckCircleIcon,
  "issues.reopened": ClockCounterClockwiseIcon,
  "issues.assigned": UserIcon,
  "issues.taken": UserIcon,
  "issues.linked": PaperclipIcon,
  "issues.shared": ShareNetworkIcon,
  "issues.unshared": EyeSlashIcon,
  "issues.signingRefused": CheckCircleIcon,
  "issues.signingCancelled": CheckCircleIcon,
  "issues.signed": CheckCircleIcon,
  "issues.biddingEnded": CheckCircleIcon,
  "tenders.opened": GavelIcon,
  "tenders.invited": GavelIcon,
  "tenders.bid": GavelIcon,
  "tenders.declined": GavelIcon,
  "esignature.sent": SignatureIcon,
  "esignature.signed": SignatureIcon,
  "esignature.refused": SignatureIcon,
  "esignature.completed": SignatureIcon,
  "esignature.cancelled": SignatureIcon,
  "esignature.signerReplaced": SignatureIcon,
};
