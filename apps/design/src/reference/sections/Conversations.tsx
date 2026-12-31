import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { AgentRequestButton } from "@graffiti/ui/AgentRequestButton";
import { Badge } from "@graffiti/ui/Badge";
import {
  CommentAnchor,
  CommentMargin,
  CommentMarginBlock,
  CommentMarginGroup,
  CommentMarginText,
  ConversationPreview,
  useConversationPassages,
  ConversationSettings,
  ConversationSkeleton,
  ConversationsProvider,
  ProposalCard,
} from "@graffiti/ui/conversations";
import type {
  ChoosePeopleProps,
  CommentPassage,
  CommentPerson,
  ConversationActions,
  ConversationPreviewComment,
  ConversationPreviewState,
  ConversationSettingsState,
  ConversationSlots,
} from "@graffiti/ui/conversations";
import {
  CommentPeopleContext,
  PLAIN_COMMENT_PARTS,
} from "@graffiti/ui/conversations/PlainComments";
import { RequestCard } from "@graffiti/ui/RequestCard";
import { RequestChoices } from "@graffiti/ui/RequestChoices";
import { Box, Stack, Text } from "@mantine/core";
import { CheckIcon, CheckSquareIcon, NotePencilIcon, UserSwitchIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import type { ViewRef } from "react-fate";

import { PREVIEW_PEOPLE } from "../../app/client/home/preview/previewPeople.ts";
import type { PreviewPersonKey } from "../../app/client/home/preview/previewPeople.ts";
import { Markdown } from "../../app/client/ui/Markdown.tsx";
import { ConversationAccess } from "../../app/tools/conversations/ConversationAccess.tsx";
import { GRAFFITI_CONVERSATION_PARTS } from "../../app/tools/conversations/slots.tsx";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/**
 * Conversations from `@graffiti/ui/conversations`, drawn with Graffiti's parts from plain data
 * through `ConversationPreview`, so nothing reaches the server and nothing is saved.
 */

const person = (key: PreviewPersonKey): CommentPerson => ({
  name: PREVIEW_PEOPLE[key].name,
  email: `${key}@example.com`,
});

const TOMAS = {
  kind: "person",
  username: "sample-blue",
  name: "Blue Sample",
  firstName: "Blue Sample",
  // Made up, so no photo to read.
  person: { name: "Blue Sample", email: null, username: "sample-blue", hasPhoto: false },
} as const;

const said = (
  who: PreviewPersonKey,
  markdown: string,
  at: string,
  replies?: ReadonlyArray<ConversationPreviewComment>,
): ConversationPreviewComment => ({ author: person(who), markdown, at, replies });

const COMMENTS: ReadonlyArray<ConversationPreviewComment> = [
  said(
    "sitamet",
    "Thanks for the walkthrough of the new cache tiers today. The diagram made it click.",
    "2026-12-14T16:20:00.000Z",
    [
      said("thealexample", "Same here. Can we get the slides?", "2026-12-14T16:40:00.000Z"),
      said("sample-blue", "Linked them in the team channel.", "2026-12-14T17:05:00.000Z"),
      said("caseycorp", "The part on eviction was the best.", "2026-12-14T18:10:00.000Z"),
      said("sitamet", "Bookmarked for onboarding.", "2026-12-15T09:00:00.000Z"),
      said("sitamet", "The recording is up too.", "2026-12-15T09:02:00.000Z"),
    ],
  ),
  said("nmcfake", "Cake is by the elevators.", "2026-12-13T10:03:00.000Z"),
  said("nmcfake", "Happy one year on the team! 🎉", "2026-12-13T10:00:00.000Z"),
];

/** Blue Sample's wall as they see it, commenting limited to the three they chose. */
const OWN_WALL = {
  visibility: "everyone",
  commenting: "chosen",
  replying: "everyone",
  locked: false,
  notify: true,
  canComment: true,
  canReply: true,
  canConfigure: true,
  chosen: [
    {
      kind: "person",
      id: person("sitamet").email,
      name: person("sitamet").name,
      role: "commenter",
    },
    { kind: "team", id: "example-edge", name: "Edge Example", role: "replier" },
    {
      kind: "person",
      id: person("thealexample").email,
      name: person("thealexample").name,
      role: "viewer",
    },
  ],
} satisfies ConversationPreviewState;

/** The same as the gear's menu reads it: the people chosen have no record in a preview. */
const OWN_SETTINGS: ConversationSettingsState = {
  id: "person:sample-blue",
  ...OWN_WALL,
  openingShows: 0,
  chosen: OWN_WALL.chosen.map(({ id, ...holder }) => ({ ...holder, grantee: id, person: null })),
};

/** Every change in the demo says so, so the composer keeps its text. */
const refuse = async () => "This is a demo, so nothing is saved.";

const ACTIONS: ConversationActions = {
  comment: refuse,
  edit: refuse,
  remove: refuse,
  restore: refuse,
  report: refuse,
  setNotify: refuse,
  configure: refuse,
};

function DemoBody({ markdown }: { markdown: string }) {
  return <Markdown referenceLength="compact">{markdown}</Markdown>;
}

function DemoChoosePeople(props: ChoosePeopleProps) {
  return (
    <ConversationAccess {...props} owner={TOMAS} kind="Wall on a profile" configure={refuse} />
  );
}

/** Graffiti's parts, with the demo's refusals, reading as `viewer`. */
function DemoProvider({ viewer, children }: { viewer: PreviewPersonKey; children: ReactNode }) {
  const slots = useMemo(
    (): ConversationSlots => ({
      ...GRAFFITI_CONVERSATION_PARTS,
      // Company emoji read the live graph, which a preview's own fate client doesn't hold.
      Body: DemoBody,
      actions: ACTIONS,
      viewer: person(viewer),
      ChoosePeople: DemoChoosePeople,
    }),
    [viewer],
  );
  return <ConversationsProvider slots={slots}>{children}</ConversationsProvider>;
}

/** Blue Sample's wall from plain data, as `viewer` sees it. */
function DemoWall({
  viewer,
  conversation,
  comments = COMMENTS,
}: {
  viewer: PreviewPersonKey;
  conversation: ConversationPreviewState;
  comments?: ReadonlyArray<ConversationPreviewComment>;
}) {
  return (
    <DemoProvider viewer={viewer}>
      <ConversationPreview
        comments={comments}
        conversation={conversation}
        name="Blue Sample’s wall"
        owner="Blue Sample"
        placeholder="Write on Blue Sample’s wall…"
        nouns={{ subject: "Blue Sample’s profile", thread: "the wall" }}
        settingsLabel="Wall settings"
      />
    </DemoProvider>
  );
}

const TAGGABLE = (["sitamet", "caseycorp"] as const).map((key) => ({
  id: key,
  name: person(key).name,
  face: <AccountAvatar name={person(key).name} size={28} />,
}));

const PLAIN_SLOTS: ConversationSlots = {
  ...PLAIN_COMMENT_PARTS,
  actions: ACTIONS,
  viewer: person("thealexample"),
};

function PlainCommentsDemo() {
  return (
    <ConversationsProvider slots={PLAIN_SLOTS}>
      <CommentPeopleContext value={TAGGABLE}>
        <ConversationPreview
          comments={[
            said(
              "sitamet",
              `@${person("caseycorp").name} can you ask them for a new quote?`,
              "2026-12-14T16:20:00.000Z",
              [said("caseycorp", "Asked this morning.", "2026-12-14T16:40:00.000Z")],
            ),
          ]}
          conversation={{ ...OWN_WALL, commenting: "everyone", canConfigure: false, chosen: [] }}
          name="Comments on Example Lifts"
          owner={null}
          placeholder="Comment on Example Lifts…"
          nouns={{ subject: "this vendor", thread: "the comments" }}
        />
      </CommentPeopleContext>
    </ConversationsProvider>
  );
}

/** A coworker's vote, shown beside their byline in a decision's discussion. */
function Voted({ children }: { children: ReactNode }) {
  return (
    <Badge size="xs" tone="info" variant="outline">
      {children}
    </Badge>
  );
}

/** A decision's discussion, as the people deciding read it under its options. */
const DISCUSSION: ReadonlyArray<ConversationPreviewComment> = [
  {
    author: person("sitamet"),
    markdown: "Landlock plus seccomp covers the file and syscall cases without root.",
    at: "2026-12-15T09:40:00.000Z",
    marker: <Voted>Voted Landlock and seccomp</Voted>,
    replies: [
      {
        author: person("thealexample"),
        markdown: "Does it hold on the older kernels in the build fleet?",
        at: "2026-12-15T10:05:00.000Z",
      },
      {
        author: person("thealexample"),
        markdown: "Some still run 5.10.",
        at: "2026-12-15T10:06:00.000Z",
      },
      {
        author: person("sample-blue"),
        markdown:
          "Landlock needs 5.13 or later. Two fleet images are older, both retiring next month.",
        at: "2026-12-15T10:12:00.000Z",
        marker: (
          <Badge size="xs" tone="neutral" variant="outline">
            Asked the agent
          </Badge>
        ),
      },
    ],
  },
  {
    author: person("caseycorp"),
    markdown:
      "A container per shell is heavier, but it’s what the security review already signed off on.",
    at: "2026-12-15T09:20:00.000Z",
    marker: <Voted>Voted Containers</Voted>,
  },
];

/** A decision request with its discussion drawn compact under the options. */
function DecisionWithDiscussion() {
  const [picked, setPicked] = useState<string | null>("landlock");
  return (
    <RequestCard
      icon={CheckSquareIcon}
      color="violet"
      label="Decision"
      title="How should agent shells be sandboxed?"
      reason="Pick one. The team sees each vote and its reason."
      actions={<AgentRequestButton variant="primary">Vote</AgentRequestButton>}
    >
      <Stack gap="sm">
        <RequestChoices
          label="How should agent shells be sandboxed?"
          value={picked}
          onChange={setPicked}
          choices={[
            { value: "landlock", label: "Landlock and seccomp", hint: "1 vote" },
            { value: "containers", label: "A container per shell", hint: "1 vote" },
          ]}
        />
        <DemoProvider viewer="leelorem">
          <ConversationPreview
            density="compact"
            comments={DISCUSSION}
            conversation={{ canComment: true, canReply: true }}
            name="the sandbox decision"
            owner={null}
            placeholder="Add to the discussion…"
            nouns={{ subject: "this decision", thread: "the discussion" }}
          />
        </DemoProvider>
      </Stack>
    </RequestCard>
  );
}

/** A note in the margin from plain data: written already, or (with no comments) being written. */
function MarginNote({ comments }: { comments: ReadonlyArray<ConversationPreviewComment> }) {
  return (
    <ConversationPreview
      density="margin"
      comments={comments}
      conversation={{ canComment: comments.length === 0, canReply: true }}
      name="this note"
      owner={null}
      placeholder="Add a note…"
      nouns={{ subject: "this passage", thread: "the note" }}
    />
  );
}

const resolved = (
  <Badge size="xs" tone="positive" icon={<CheckIcon size={11} />}>
    Resolved
  </Badge>
);

/** A design doc with three notes: one being discussed, one resolved, one being written. */
function NotedDoc() {
  return (
    <DemoProvider viewer="sitamet">
      <CommentMargin>
        <CommentMarginBlock>
          <Text size="sm" fw={600}>
            Cache tiers
          </Text>
        </CommentMarginBlock>
        <CommentMarginBlock
          notes={[
            {
              anchor: "ttl",
              note: (
                <MarginNote
                  comments={[
                    said(
                      "thealexample",
                      "Five minutes is long for the status pill.",
                      "2026-12-14T16:20:00.000Z",
                      [
                        said(
                          "sample-blue",
                          "It reads the shorter tier.",
                          "2026-12-14T16:40:00.000Z",
                        ),
                        said("thealexample", "Then say so here.", "2026-12-14T16:52:00.000Z"),
                      ],
                    ),
                  ]}
                />
              ),
            },
          ]}
        >
          <Text size="sm">
            Every answer from a shared service is kept in the isolate’s memory first.{" "}
            <CommentAnchor anchor="ttl" n={1}>
              Answers anyone could see stay for five minutes
            </CommentAnchor>
            , and answers that depend on who asks stay for one, keyed by the viewer.
          </Text>
        </CommentMarginBlock>
        <CommentMarginBlock
          notes={[
            {
              anchor: "evict",
              note: (
                <MarginNote
                  comments={[
                    {
                      ...said(
                        "caseycorp",
                        "Which goes first under pressure?",
                        "2026-12-14T17:00:00.000Z",
                      ),
                      marker: resolved,
                    },
                  ]}
                />
              ),
            },
          ]}
        >
          <Text size="sm">
            When memory runs short,{" "}
            <CommentAnchor anchor="evict" n={2} state="resolved">
              the oldest per-viewer answers go first
            </CommentAnchor>
            , since they help one person and shared ones help everyone.
          </Text>
        </CommentMarginBlock>
        <CommentMarginBlock notes={[{ anchor: "edge", note: <MarginNote comments={[]} /> }]}>
          <Text size="sm">
            A second tier at the edge is planned:{" "}
            <CommentAnchor anchor="edge" n={3} state="active">
              it would keep shared answers for an hour
            </CommentAnchor>{" "}
            and refresh them in the background.
          </Text>
        </CommentMarginBlock>
      </CommentMargin>
    </DemoProvider>
  );
}

const AGENT_REPLY = `**Cache tiers: what I found**

Every answer from a shared service is kept in the isolate’s memory first. Answers anyone could see stay for five minutes, and answers that depend on who asks stay for one.

When memory runs short, the oldest per-viewer answers go first, since shared ones help everyone.`;

/** Rendered Markdown with a note on one passage; selecting words offers Annotate, which adds one. */
function AnnotatedMarkdown() {
  const [notes, setNotes] = useState<ReadonlyArray<{ text: string; occurrence: number }>>([
    { text: "stay for five minutes", occurrence: 0 },
  ]);
  const passages = notes.map((quote, index): CommentPassage => ({
    anchor: `${quote.text}:${String(quote.occurrence)}`,
    quote,
    n: index + 1,
    state: index === 0 ? "resolved" : "open",
    note: (
      <Text size="sm">
        {index === 0 ? "Five minutes is long for the status pill." : "A note on this passage."}
      </Text>
    ),
  }));
  return (
    <CommentMargin>
      <CommentMarginText
        passages={passages}
        selectionActions={[
          {
            label: "Annotate",
            icon: NotePencilIcon,
            onSelect: (quote) => setNotes((current) => [...current, quote]),
          },
        ]}
      >
        <Markdown>{AGENT_REPLY}</Markdown>
      </CommentMarginText>
    </CommentMargin>
  );
}

/** A short message with a long note, then two more: the note runs down beside them. */
function NotedMessages() {
  return (
    <DemoProvider viewer="sitamet">
      <CommentMarginGroup style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <CommentMargin>
          <CommentMarginBlock
            notes={[
              {
                anchor: "retry",
                note: (
                  <MarginNote
                    comments={[
                      said(
                        "sample-blue",
                        "Which failures does it try again? One that timed out may have gone through, and running it twice would send the email twice.",
                        "2026-12-14T16:20:00.000Z",
                        [
                          said(
                            "sitamet",
                            "Only those that never connected.",
                            "2026-12-14T16:32:00.000Z",
                          ),
                        ],
                      ),
                    ]}
                  />
                ),
              },
            ]}
          >
            <Text size="sm">
              <CommentAnchor anchor="retry" n={1}>
                Failed jobs run again
              </CommentAnchor>{" "}
              after a minute.
            </Text>
          </CommentMarginBlock>
        </CommentMargin>
        <CommentMargin>
          <CommentMarginBlock>
            <Text size="sm">Each one is tried three times at most.</Text>
          </CommentMarginBlock>
        </CommentMargin>
        <CommentMargin>
          <CommentMarginBlock
            notes={[
              {
                anchor: "bell",
                note: (
                  <MarginNote
                    comments={[
                      said("thealexample", "And the team’s channel?", "2026-12-14T16:40:00.000Z"),
                    ]}
                  />
                ),
              },
            ]}
          >
            <Text size="sm">
              Then{" "}
              <CommentAnchor anchor="bell" n={2}>
                whoever started it gets a notification
              </CommentAnchor>
              .
            </Text>
          </CommentMarginBlock>
        </CommentMargin>
      </CommentMarginGroup>
    </DemoProvider>
  );
}

/** A coworker's question on a passage of the reply, with its answer. */
const ASKED: ReadonlyArray<ConversationPreviewComment> = [
  {
    ...said(
      "caseycorp",
      "Does this hold for answers from the People directory too?",
      "2026-12-17T15:05:00.000Z",
      [said("sitamet", "Yes, it’s shared by everyone.", "2026-12-17T15:12:00.000Z")],
    ),
    quote: { text: "the oldest per-viewer answers go first", occurrence: 0 },
  },
];

/**
 * The reply's own annotation and a conversation's comments in one margin: the app's passage, the
 * conversation's from `useConversationPassages`, and both selection actions in one bar.
 */
function ReplyWithBoth({ conversation }: { conversation: ViewRef<"Conversation"> }) {
  const asked = useConversationPassages(conversation, {
    placeholder: "Ask a coworker…",
    action: { label: "Ask a coworker", icon: UserSwitchIcon },
    numbered: false,
  });
  const annotation: CommentPassage = {
    anchor: "annotation",
    quote: { text: "stay for five minutes", occurrence: 0 },
    n: 1,
    state: "resolved",
    note: <Text size="sm">Five minutes is long for the status pill.</Text>,
  };
  return (
    <CommentMargin>
      <CommentMarginText
        passages={[annotation, ...asked.passages]}
        selectionActions={[
          { label: "Annotate", icon: NotePencilIcon, onSelect: () => undefined },
          ...(asked.action ? [asked.action] : []),
        ]}
      >
        <Markdown>{AGENT_REPLY}</Markdown>
      </CommentMarginText>
      {asked.dialogs}
    </CommentMargin>
  );
}

const PROPOSAL = `Run the restart test in Firefox too, chained after nth() so it covers the module graph worker before you push.`;

/** A proposal's conversation: notes on passages of its text, and replies to all of it. */
const PROPOSAL_COMMENTS: ReadonlyArray<ConversationPreviewComment> = [
  said(
    "sitamet",
    "Agreed, CI only runs Chrome today, so this is the one place we’d see it.",
    "2026-12-17T15:20:00.000Z",
  ),
  {
    ...said(
      "caseycorp",
      "nth() runs after the worker starts, so this is the order we want.",
      "2026-12-17T15:05:00.000Z",
      [said("thealexample", "Good, then it stays as written.", "2026-12-17T15:12:00.000Z")],
    ),
    quote: { text: "chained after nth()", occurrence: 0 },
  },
];

/** A conversation about a proposal's text, with `viewer` able to comment and reply. */
function ProposalThread() {
  return (
    <ConversationPreview
      comments={PROPOSAL_COMMENTS}
      conversation={{ canComment: true, canReply: true }}
      about={<Text size="sm">{PROPOSAL}</Text>}
      density="compact"
      name="Michael’s proposal"
      owner="Michael"
      placeholder="Reply, or select words to comment on them…"
      nouns={{ subject: "the proposal", thread: "its conversation" }}
    />
  );
}

/** Michael's proposal to Alexander, as `viewer` sees it. */
function DemoProposal({
  viewer,
  defaultOpened = false,
}: {
  viewer: PreviewPersonKey;
  defaultOpened?: boolean;
}) {
  return (
    <DemoProvider viewer={viewer}>
      <ProposalCard
        author={person("nmcfake")}
        recipient="Alexander"
        at={Date.parse("2026-12-17T15:00:00.000Z")}
        text={PROPOSAL}
        notes={1}
        replies={1}
        defaultOpened={defaultOpened}
        decision={
          viewer === "thealexample"
            ? { onSend: () => undefined, onEdit: () => undefined, onDecline: () => undefined }
            : undefined
        }
      >
        <ProposalThread />
      </ProposalCard>
    </DemoProvider>
  );
}

export function Conversations() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Conversations"
        description="Comments and replies on a profile, a team, or anything else, with who can see, comment, and reply decided by its owner."
      />

      <Entry
        name="ConversationThread"
        from="@graffiti/ui/conversations"
        purpose="One conversation: the composer, or a line saying why you can’t comment, then comments newest first with their replies, a long thread folded to its latest. Edit, delete, report, and restore follow what the viewer may do. Graffiti wraps it as Conversation (apps/design/src/app/tools/conversations/), reading it through fate and drawing it as a page’s Wall section."
        props={[
          [
            "conversation",
            "the ref `useRequest` gives for the `ConversationView` of `createConversationViews`, the views the app gives `ConversationsProvider`",
          ],
          [
            "name, owner, placeholder",
            "what it’s called, its owner’s first name, the composer’s prompt",
          ],
          ["nouns", "what the settings’ meaning lines call the subject and the thread"],
          ["frame", "where the settings gear goes: a section’s heading"],
        ]}
        insteadOf="a thread of its own per page, like the wall’s"
      >
        <Variant label="As its owner, with commenting limited to people Blue Sample chose">
          <DemoWall viewer="sample-blue" conversation={OWN_WALL} />
        </Variant>
      </Entry>

      <Entry
        name="ConversationPreview"
        from="@graffiti/ui/conversations"
        purpose="The real ConversationThread drawn from plain data: made-up people, comments, replies, and times, with its switches and what the viewer may do. Nothing is fetched or saved, and every change says it’s a preview. For sketches, previews, and this reference; reactions are left out, since they read the app’s own data."
        props={[
          ["comments", "plain comments: author, markdown, at, and replies"],
          [
            "conversation",
            "its switches and what the viewer may do; read-only and open when left out",
          ],
          ["name, owner, placeholder, nouns", "as ConversationThread takes them"],
        ]}
        insteadOf="drawing a thread by hand in a sketch"
      >
        <Variant label="A thread as a reader sees it, with a long one folded">
          <DemoWall viewer="caseycorp" conversation={{ canComment: true, canReply: true }} />
        </Variant>
      </Entry>

      <Entry
        name="PlainComments"
        from="@graffiti/ui/conversations/PlainComments"
        purpose="PLAIN_COMMENT_PARTS, the slots for an app whose comments are plain text: a text field that tags people with @, their names on a tint, and initials for a face. Spread them into ConversationsProvider’s slots, and give CommentPeopleContext who can be tagged. A vendor’s comments use it."
      >
        <Variant label="plain text, as someone who can comment sees it">
          <PlainCommentsDemo />
        </Variant>
      </Entry>

      <Entry
        name="Compact"
        purpose="The compact density, for a conversation inside a card, like a decision’s discussion under its options: 20px faces, replies folded to a count, Reply, reactions, and ⋯ on hover or focus (always on touch), and a one-line composer until it’s focused. marker puts the app’s own words beside a byline, so a vote’s reason or an agent’s answer sits in the same thread."
        props={[
          ["density", "compact inside a card; comfortable by default"],
          ["marker", "(comment) => what the app shows beside its byline, from its own data"],
        ]}
        insteadOf="a full-size thread squeezed into a card"
      >
        <Variant label="A decision’s discussion inside a RequestCard">
          <DecisionWithDiscussion />
        </Variant>
      </Entry>

      <Entry
        name="CommentMargin"
        from="@graffiti/ui/conversations"
        purpose="Notes beside the passages they’re about, like comments on a document or annotations on an agent’s reply. Each passage is a CommentAnchor, highlighted and numbered, and each note sits level with it in the margin, pushed down when the one above runs long. Where the text would get too narrow, on a phone or in a narrow pane, notes fold under their paragraphs. A note is a conversation in the margin density: compact sizes, one comment with every reply shown, and a one-line Reply box at its foot."
        props={[
          ["CommentMargin width", "the margin’s width; 320 by default"],
          ["CommentMarginBlock notes", "the notes about its passages: an anchor and what to show"],
          [
            "CommentAnchor anchor, n, state",
            "the note it’s about, its number, and open, active, or resolved",
          ],
          ['density="margin"', "on ConversationThread or ConversationPreview, for the note itself"],
        ]}
        insteadOf="quoting a passage into a reply, or a highlight and thread drawn by hand"
      >
        <Variant label="A design doc with a discussed, a resolved, and a new note">
          <NotedDoc />
        </Variant>
        <Variant label="In a phone-wide pane, notes fold under their paragraphs">
          <Box maw={390}>
            <NotedDoc />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="CommentMarginGroup"
        from="@graffiti/ui/conversations"
        purpose="Texts one after another whose notes share a margin, like a conversation’s messages, each in a CommentMargin of its own. A long note runs down beside the texts below, and pushes down only the notes it would cover, so a short message with a long note leaves no hole under it."
        props={[["a div’s props", "it lays the texts out; keep the margin free beside each"]]}
        insteadOf="one CommentMargin after another, where each text waits for the notes of the one above"
      >
        <Variant label="A short message whose long note runs beside the next">
          <NotedMessages />
        </Variant>
      </Entry>

      <Entry
        name="CommentMarginText"
        from="@graffiti/ui/conversations"
        purpose="Notes on passages of text the app renders itself, like an agent’s reply in Markdown, inside a CommentMargin. Each passage is found by its words rather than its markup, highlighted and numbered where it is, and its note sits beside it or folds under its paragraph. Selecting words offers the app’s actions in a bar under them, with the selection as a passage to keep. A note whose passage is gone goes after the text."
        props={[
          [
            "passages",
            "each note: an anchor, its passage (text and which match), n, state, and what to show",
          ],
          [
            "selectionActions",
            "what the bar under a selection offers: a label, an icon, and what it does with the passage",
          ],
          [
            "quoteOf, findQuote",
            "a selection as a passage to keep, and a passage found again in the text",
          ],
        ]}
        insteadOf="wrapping passages in CommentAnchor where the app doesn’t draw the text itself"
      >
        <Variant label="An agent’s reply with one answered note; select words to annotate them">
          <AnnotatedMarkdown />
        </Variant>
        <Variant label="In a phone-wide pane, the note folds under its paragraph">
          <Box maw={390}>
            <AnnotatedMarkdown />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="Comments about a passage"
        purpose="A conversation about a text, like a proposal’s: give ConversationThread or ConversationPreview the text as about. Comments that keep a passage (its words and which match) sit beside it, numbered oldest first, in a CommentMargin’s margin or folded under their paragraph, each with its replies. Selecting words offers Comment to anyone who can comment, with a composer where its note will go. The rest of the comments, about all of it, follow as usual."
        props={[
          ["about", "the text the conversation is about, rendered by the app"],
          ["quote", "on a preview comment: the passage it’s about; comments keep one when written"],
        ]}
        insteadOf="keeping passages in the app and drawing notes with CommentMarginText by hand"
      >
        <Variant label="A proposal’s conversation, with a note and a reply; select words to comment">
          <DemoProvider viewer="caseycorp">
            <ProposalThread />
          </DemoProvider>
        </Variant>
      </Entry>

      <Entry
        name="useConversationPassages"
        from="@graffiti/ui/conversations"
        purpose="A conversation’s comments about passages, for text whose margin also holds the app’s own notes, like an agent’s reply with its annotations. It returns the comments as passages for the app’s CommentMarginText, a selection action that opens a composer quoting the selection, and the dialogs the threads open. ConversationThread draws its about with it."
        props={[
          ["placeholder", "the composer’s placeholder"],
          ["action", "the selection action’s label and icon; Comment by default"],
          ["numbered", "off where the app numbers its own passages in the same margin"],
        ]}
        insteadOf="a second margin beside the app’s, or a conversation with about drawn under the text"
      >
        <Variant label="An annotation and a coworker’s question in one margin; select words to see both actions">
          <DemoProvider viewer="caseycorp">
            <ConversationPreview
              comments={ASKED}
              conversation={{ canComment: true, canReply: true }}
              name="the reply"
              owner={null}
              placeholder="Ask a coworker…"
              nouns={{ subject: "the reply", thread: "its comments" }}
            >
              {(conversation) => <ReplyWithBoth conversation={conversation} />}
            </ConversationPreview>
          </DemoProvider>
        </Variant>
      </Entry>

      <Entry
        name="ProposalCard"
        from="@graffiti/ui/conversations"
        purpose="A message someone proposed for a thread’s owner to send, waiting above the composer for everyone who can see the thread. Its header on the proposal’s tint says who proposed it to whom and when, with its note and reply counts, and folds it to one line. Open, it holds a conversation about its text, so notes sit beside the words they’re about and replies follow. The owner sends it, edits it first, or declines it; everyone else reads who it waits on."
        props={[
          [
            "author, yours, recipient, at",
            "who proposed it, whether it’s the viewer, who it waits on, and when",
          ],
          ["text, notes, replies", "what it says, one line while folded, and the header’s counts"],
          ["decision", "Send, Edit then send, and Decline, for the person it waits on"],
          ["permalink, menu", "its link and right-click menu, as RequestCard takes them"],
          ["children", "its conversation: a ConversationThread with about"],
        ]}
        insteadOf="a proposal drawn inside the composer, or as a plain message"
      >
        <Variant label="As a coworker who can see the thread">
          <DemoProposal viewer="caseycorp" defaultOpened />
        </Variant>
        <Variant label="As Alexander, the thread’s owner, folded">
          <DemoProposal viewer="thealexample" />
        </Variant>
      </Entry>

      <Entry
        name="ConversationSettings"
        from="@graffiti/ui/conversations"
        purpose="The owner’s gear: who can see, comment, and reply, each Everyone or People you choose; the people chosen, with Choose people… opening Manage access; Lock comments; and Notify me. Each change applies as it’s made. ConversationThread puts it in its frame’s heading for the owner."
      >
        <Variant label="Commenting limited to three chosen">
          <DemoProvider viewer="sample-blue">
            <ConversationSettings
              conversation={OWN_SETTINGS}
              label="Wall settings"
              nouns={{ subject: "your profile", thread: "the wall" }}
              onChoosePeople={() => undefined}
            />
          </DemoProvider>
        </Variant>
      </Entry>

      <Entry
        name="Closed lines"
        purpose="Where the composer would be, for someone who can’t comment: one dimmed line saying why, so a closed thread reads as decided, not broken. With no comments, it reads No comments yet."
      >
        <Variant label="Commenting limited to chosen people, as Sasha">
          <DemoWall viewer="caseycorp" conversation={{ commenting: "chosen", canReply: true }} />
        </Variant>
        <Variant label="Locked">
          <DemoWall viewer="caseycorp" conversation={{ locked: true }} />
        </Variant>
        <Variant label="Commenting and replying limited, and nothing written yet">
          <DemoWall
            viewer="caseycorp"
            conversation={{ commenting: "chosen", replying: "chosen" }}
            comments={[]}
          />
        </Variant>
      </Entry>

      <Entry
        name="ConversationSkeleton"
        from="@graffiti/ui/conversations"
        purpose="The thread while it loads: the composer with your face for real, and comment placeholders only once the wait runs long, since most conversations answer sooner."
      >
        <Variant label="Loading">
          <DemoProvider viewer="caseycorp">
            <ConversationSkeleton />
          </DemoProvider>
        </Variant>
      </Entry>
    </Stack>
  );
}
