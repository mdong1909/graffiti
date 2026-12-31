import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { ConversationPreview, ConversationsProvider } from "@graffiti/ui/conversations";
import type {
  ConversationPreviewComment,
  ConversationPreviewState,
  ConversationSlots,
} from "@graffiti/ui/conversations";
import {
  CommentPeopleContext,
  PLAIN_COMMENT_PARTS,
} from "@graffiti/ui/conversations/PlainComments";
import { Section } from "@graffiti/ui/Section";

/** What the estate's own people say about a vendor, as its page in the app has it. Nothing is saved. */
export const SketchedComments = ({ vendorName }: { vendorName: string }) => (
  <ConversationsProvider slots={SLOTS}>
    <CommentPeopleContext value={PEOPLE}>
      <ConversationPreview
        comments={COMMENTS}
        conversation={OPEN_TO_STAFF}
        name={`Comments on ${vendorName}`}
        owner={null}
        placeholder={`Comment on ${vendorName}…`}
        audience="Everyone but contractors"
        nouns={{ subject: "this vendor", thread: "the comments" }}
        frame={({ children }) => (
          <Section id="comments" title="Comments">
            {children}
          </Section>
        )}
      />
    </CommentPeopleContext>
  </ConversationsProvider>
);

const MARCUS = { name: "Marcus Example", email: "marcus@example.com" };
const PRIYA = { name: "Priya Example", email: "priya@example.com" };
const NORA = { name: "Nora Example", email: "nora@example.com" };

const PEOPLE = [MARCUS, PRIYA].map(({ name, email }) => ({
  id: email,
  name,
  face: <AccountAvatar name={name} size={28} />,
}));

const refuse = async () => await Promise.resolve("This is a sketch, so nothing is saved.");

const SLOTS: ConversationSlots = {
  ...PLAIN_COMMENT_PARTS,
  viewer: NORA,
  actions: {
    comment: refuse,
    edit: refuse,
    remove: refuse,
    restore: refuse,
    report: refuse,
    setNotify: refuse,
    configure: refuse,
  },
};

const OPEN_TO_STAFF: ConversationPreviewState = {
  visibility: "everyone",
  commenting: "everyone",
  replying: "everyone",
  locked: false,
  notify: null,
  canComment: true,
  canReply: true,
  canConfigure: false,
  chosen: [],
};

const COMMENTS: ReadonlyArray<ConversationPreviewComment> = [
  {
    author: PRIYA,
    markdown: "Their price goes up in March, so ask for quotes from two others before we renew.",
    at: "2026-12-14T16:20:00.000Z",
  },
  {
    author: MARCUS,
    markdown:
      "They came within two hours when lift 2 stopped, and the sensor they replaced has held since.",
    at: "2026-12-12T09:10:00.000Z",
    replies: [
      {
        author: NORA,
        markdown: "Good to know. Did they charge for the evening call?",
        at: "2026-12-12T10:02:00.000Z",
      },
      {
        author: MARCUS,
        markdown: "No, the contract covers it.",
        at: "2026-12-12T10:15:00.000Z",
      },
    ],
  },
];
