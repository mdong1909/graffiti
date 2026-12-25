import { FlowGallery } from "../../flows/flow-gallery";
import type { UserFlow } from "../../flows/user-flow";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "Invite flow",
  summary:
    "Every screen from inviting someone to the estate to them joining, on desktop and phone, with a comment under each.",
  tradeOff:
    "The pictures are from one run on December 25, 2026, in light mode, so they don’t follow later changes until they’re taken again.",
  status: "mirror",
  order: 10,
};

export const Sketch = () => <FlowGallery flow={FLOW} />;

const FLOW: UserFlow = {
  slug: "invite",
  title: "Invite flow",
  stages: [
    {
      title: "Invite",
      description: "An admin adds people from the estate’s settings.",
      screens: [
        { file: "members", label: "Members, with the Invite button" },
        { file: "dialog-empty", label: "The dialog on opening" },
        { file: "dialog-invalid", label: "Invite pressed with no email" },
        { file: "dialog-filled", label: "Three people to invite" },
        { file: "invited", label: "Listed under Invited until they answer" },
        { file: "invited-menu", label: "Resend or remove an invite" },
        { file: "invited-resent", label: "After resending" },
      ],
    },
    {
      title: "Bulk import",
      description: "The same dialog’s second tab, for inviting many people from a CSV file.",
      screens: [
        { file: "import", label: "The Bulk Import tab" },
        { file: "import-template", label: "The file Template downloads, opened" },
        { file: "import-invalid", label: "A file with a role that doesn’t exist" },
        { file: "import-filled", label: "A good file fills in the first tab, to check" },
        { file: "import-invited", label: "After pressing Invite" },
      ],
    },
    {
      title: "Join",
      description: "Someone without an account, starting from their email.",
      screens: [
        { file: "email", label: "The email" },
        { file: "join", label: "Accept opens the join page" },
        { file: "join-invalid", label: "Create account pressed with nothing filled in" },
        { file: "join-filled", label: "Everything filled in" },
        { file: "home", label: "Signed in, on home" },
        { file: "joined", label: "The admin finds them in Members" },
      ],
    },
    {
      title: "Join with Google or Microsoft",
      description:
        "They skip the join form, so they’re asked for their number once they’re signed in.",
      screens: [
        { file: "provider-number", label: "Straight after signing in" },
        { file: "provider-number-invalid", label: "Continue pressed with no number" },
      ],
    },
    {
      title: "Decline",
      description: "Someone who doesn’t want to join, from the same email.",
      screens: [
        { file: "decline", label: "Decline opens this page" },
        { file: "declined", label: "After declining" },
      ],
    },
    {
      title: "Join with an account",
      description: "Rare, because accounts only come from an invite.",
      screens: [
        { file: "account-notice", label: "A notice in their settings" },
        { file: "account-dialog", label: "View invites" },
        { file: "account-link", label: "Or Accept in the email" },
        { file: "account-accepted", label: "After accepting" },
      ],
    },
    {
      title: "Links that don’t work",
      description: "Opened again after joining, or wrong or expired.",
      screens: [
        { file: "link-used", label: "Already accepted" },
        { file: "link-invalid", label: "Wrong or expired" },
      ],
    },
  ],
};
