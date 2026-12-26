// @ts-nocheck -- it reads records, and there is no server to type them yet

import { settleFateAction } from "@graffiti/client/fate/useFateAction.ts";
import { phrasingToMarkdown } from "@graffiti/shared/markdown/markdownTree.ts";
import { personMentionNode } from "@graffiti/shared/markdown/mentions.ts";
import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import type {
  ChoosePeopleProps,
  CommentEditorProps,
  CommentPerson,
  ConversationActions,
  ConversationChange,
  ConversationSlots,
} from "@graffiti/ui/conversations";
import { Pending } from "@graffiti/ui/loading/Pending";
import { EditorHints } from "@graffiti/ui/markdown/EditorHints";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import type { ReactNode } from "react";
import { lazy, useMemo } from "react";
import { useFateClient } from "react-fate";

import { AdminButton } from "../../client/admin/AdminButton.tsx";
import { Editor } from "../../client/editor/Editor.tsx";
import { EDITOR_HINTS } from "../../client/editor/hints.ts";
import { openHelp } from "../../client/help/helpStore.ts";
import { Byline } from "../../client/identity/Byline.tsx";
import { PersonAvatar } from "../../client/identity/PersonAvatar.tsx";
import { TeamMark } from "../../client/identity/TeamMark.tsx";
import { ReactionRow } from "../../client/reactions/ReactionRow.tsx";
import { Markdown } from "../../client/ui/Markdown.tsx";
import { useCurrentUser } from "../../client/useCurrentUser.ts";
import { linkReferences } from "../../shared/references.ts";
import type { InlineEmoji } from "../../shared/references.ts";
import { getCloudflareUsername, getUserDisplayName } from "../../shared/user.ts";
import { useCompanyEmoji } from "../emoji/useCompanyEmoji.ts";
import { commentHref } from "./links.ts";
import type { ConversationOwner } from "./owner.ts";
import { conversationPerson } from "./person.ts";
import { CONVERSATION_VIEWS } from "./views.ts";

const { CommentEntryView, CommentView, ConversationView } = CONVERSATION_VIEWS;

// Choose people searches people and teams through the tool registry, so it loads when the owner
// opens it rather than with every profile and team page.
const ConversationAccess = lazy(() =>
  import("./ConversationAccess.tsx").then((module) => ({ default: module.ConversationAccess })),
);

/**
 * What Graffiti draws in a conversation (`@graffiti/ui/conversations`'s slots): its editor,
 * people, Markdown with company emoji, reactions, admin buttons, and permalinks, and the
 * `conversation.*` mutations. Kept stable for one owner.
 */

type ConfigureInput = Parameters<
  ReturnType<typeof useFateClient>["mutations"]["conversation"]["configure"]
>[0]["input"];

/** The switches a change sets, without its grants. */
type ConversationSwitches = Omit<ConversationChange, "grants">;

/** What a write shows when the server gave no reason. */
const FAILED = "Couldn’t save that. Try again.";

function CommentEditor(props: CommentEditorProps) {
  return <Editor {...props} referenceLength="compact" />;
}

const NO_EMOJI: ReadonlyMap<string, InlineEmoji> = new Map();

/**
 * A comment's text, with references linked and the company's emoji drawn. When the emoji can't be
 * read their names stay as they were written: failing here would take the whole conversation with
 * it, and what someone was typing.
 */
function CommentBody({ markdown }: { markdown: string }) {
  return (
    <QuietErrorBoundary
      name="Emoji in a comment"
      fallback={<LinkedComment markdown={markdown} emoji={NO_EMOJI} />}
    >
      <EmojifiedComment markdown={markdown} />
    </QuietErrorBoundary>
  );
}

function EmojifiedComment({ markdown }: { markdown: string }) {
  const { byShortcode } = useCompanyEmoji();
  const emoji = useMemo(
    () =>
      new Map<string, InlineEmoji>(
        [...byShortcode.values()].map((entry) => [
          entry.name,
          { src: entry.src, stillSrc: entry.stillSrc },
        ]),
      ),
    [byShortcode],
  );
  return <LinkedComment markdown={markdown} emoji={emoji} />;
}

function LinkedComment({
  markdown,
  emoji,
}: {
  markdown: string;
  emoji: ReadonlyMap<string, InlineEmoji>;
}) {
  const linked = useMemo(() => linkReferences(markdown, { emoji }), [markdown, emoji]);
  return <Markdown referenceLength="compact">{linked}</Markdown>;
}

function CommentAvatar(props: {
  person: CommentPerson;
  size: number;
  linked?: boolean | undefined;
}) {
  return (
    <PersonAvatar
      person={conversationPerson(props.person)}
      size={props.size}
      linked={props.linked ?? true}
    />
  );
}

function CommentByline({
  anchor,
  ...props
}: {
  person: CommentPerson;
  at: number;
  anchor: string;
  verb: string;
  edited: boolean;
  children?: ReactNode;
}) {
  return <Byline {...props} person={conversationPerson(props.person)} target={anchor} />;
}

function CommentReactions({ target, size }: { target: string; size: "sm" | "xs" }) {
  return <ReactionRow target={target} size={size} />;
}

function CommentTeamMark(props: { team: { name: string; slug: string }; size: number }) {
  return <TeamMark {...props} />;
}

function ModeratorButton(props: {
  audit: string;
  loading?: boolean | undefined;
  loadingLabel?: string | undefined;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <AdminButton
      audit={props.audit}
      loading={props.loading ?? false}
      loadingLabel={props.loadingLabel}
      onClick={props.onClick}
    >
      {props.children}
    </AdminButton>
  );
}

/** The mention a reply to `person` starts with, inline so it reads as the start of a sentence. */
function answeringMention(person: CommentPerson): string {
  const username = getCloudflareUsername(person.email);
  if (!username) {
    return "";
  }
  const node = personMentionNode(person.name, username);
  if (node.type === "textDirective") {
    node.attributes = { ...node.attributes, view: "link" };
  }
  return `${phrasingToMarkdown([node])} `;
}

/**
 * How Graffiti draws a conversation, apart from its mutations, who's reading, and Choose people:
 * the editor, people, Markdown, reactions, admin buttons, and permalinks. Graffiti UI's demo draws
 * with these too.
 */
export const GRAFFITI_CONVERSATION_PARTS = {
  Editor: CommentEditor,
  Body: CommentBody,
  Avatar: CommentAvatar,
  Byline: CommentByline,
  TeamMark: CommentTeamMark,
  Reactions: CommentReactions,
  ModeratorButton,
  hints: <EditorHints hints={EDITOR_HINTS} compact onHelp={() => openHelp("writing")} />,
  mention: answeringMention,
  commentHref: (comment: { conversation: string; id: string; parentId: string | null }) =>
    commentHref(comment) ?? "",
} satisfies Omit<ConversationSlots, "actions" | "viewer" | "ChoosePeople">;

/** Graffiti's slots for `owner`'s conversation, the same object while the owner stays the same. */
export function useGraffitiConversationSlots(
  owner: ConversationOwner,
  kind: string,
): ConversationSlots {
  const fate = useFateClient();
  const { user } = useCurrentUser();
  const email = user?.email ?? null;
  const viewerName = user ? getUserDisplayName(user) : null;
  // Pages pass the owner as a new object on every render; the slots change only when it does.
  const ownerKey = JSON.stringify(owner);
  const stableOwner = useMemo(() => owner, [ownerKey]);

  return useMemo(() => {
    const { conversation } = fate.actions;
    const actions: ConversationActions = {
      comment: async ({ comment, into, position }) => {
        const input = {
          conversation: comment.conversation,
          id: comment.id,
          markdown: comment.markdown,
        };
        const write = { insert: { into, position }, optimistic: comment };
        return comment.parentId
          ? settleFateAction(
              conversation.comment.with(CommentEntryView),
              { ...write, input: { ...input, parentId: comment.parentId } },
              FAILED,
            )
          : settleFateAction(
              conversation.comment.with(CommentView),
              {
                ...write,
                input:
                  comment.quote === null
                    ? input
                    : {
                        ...input,
                        quote: { text: comment.quote, occurrence: comment.quoteOccurrence },
                      },
              },
              FAILED,
            );
      },
      edit: (id, markdown) =>
        settleFateAction(
          conversation.edit.with(CommentEntryView),
          { input: { id, markdown } },
          FAILED,
        ),
      remove: (id) =>
        settleFateAction(conversation.delete.with(ConversationView), { input: { id } }, FAILED),
      restore: (id) =>
        settleFateAction(conversation.restore.with(CommentEntryView), { input: { id } }, FAILED),
      report: (id, reason) =>
        settleFateAction(
          conversation.report.with(CommentEntryView),
          { input: { id, reason } },
          FAILED,
        ),
      setNotify: (key, notify) =>
        settleFateAction(
          conversation.setNotify.with(ConversationView),
          { input: { conversation: key, notify }, optimistic: { id: key, notify } },
          FAILED,
        ),
      configure: async (key, change) => {
        // Only what changed is sent, and shown at once; the rest stays as it is.
        const switches: ConversationSwitches = {};
        if (change.visibility) {
          switches.visibility = change.visibility;
        }
        if (change.commenting) {
          switches.commenting = change.commenting;
        }
        if (change.replying) {
          switches.replying = change.replying;
        }
        if (change.locked !== undefined) {
          switches.locked = change.locked;
        }
        const input: ConfigureInput = { conversation: key, ...switches };
        if (change.grants) {
          input.grants = [...change.grants];
        }
        return settleFateAction(
          conversation.configure.with(ConversationView),
          { input, optimistic: { id: key, ...switches } },
          FAILED,
        );
      },
    };
    const ChoosePeople = (props: ChoosePeopleProps) => (
      <Pending fallback={null} detail="none">
        <ConversationAccess
          {...props}
          owner={stableOwner}
          kind={kind}
          configure={actions.configure}
        />
      </Pending>
    );
    return {
      ...GRAFFITI_CONVERSATION_PARTS,
      actions,
      viewer: email && viewerName ? { email, name: viewerName } : null,
      ChoosePeople,
    };
  }, [fate, email, viewerName, stableOwner, kind]);
}
