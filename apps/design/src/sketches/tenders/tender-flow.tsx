import { FlowGallery } from "../../flows/flow-gallery";
import type { UserFlow } from "../../flows/user-flow";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "Tender flow",
  summary:
    "Every screen from opening a tender to reading its bids, on desktop and phone, with a comment under each.",
  tradeOff:
    "The pictures are from one run on December 27, 2026, in light mode, so they don’t follow later changes until they’re taken again.",
  status: "mirror",
  order: 10,
};

export const Sketch = () => <FlowGallery flow={FLOW} />;

const FLOW: UserFlow = {
  slug: "tender",
  title: "Tender flow",
  stages: [
    {
      title: "The agent opens a tender",
      description: "An agent says what the work is, when bids close and who to ask.",
      screens: [
        { file: "list-empty", label: "No tenders yet" },
        { file: "new-tender", label: "New tender" },
        { file: "new-tender-filled", label: "New tender, filled in" },
        { file: "review-tender", label: "Check the deadline and recipients" },
        { file: "tender-opened", label: "The tender is open" },
        { file: "invite-vendors", label: "Invite another vendor" },
      ],
    },
    {
      title: "A vendor bids",
      description: "Each vendor starts from their own email. They have no account.",
      screens: [
        { file: "invite-email", label: "The invite email" },
        { file: "bid-page", label: "The tender, from the link" },
        { file: "decline", label: "Declining" },
        { file: "declined", label: "The vendor declined" },
        { file: "bid-uen", label: "Their UEN, checked" },
        { file: "bid-refused", label: "A file that isn’t a PDF" },
        { file: "bid-review", label: "Review the PDF before sending" },
        { file: "bid-sent", label: "The bid is sent" },
        { file: "bid-replace", label: "Check the UEN before replacing a bid" },
        { file: "bid-receipt", label: "The receipt email" },
      ],
    },
    {
      title: "The estate waits for the deadline",
      description: "The agent and the council see who has bid, but not what.",
      screens: [
        { file: "list-taking-bids", label: "The list, accepting bids" },
        { file: "list-statuses", label: "Every status" },
        { file: "tender-sealed", label: "The tender, with sealed bids" },
        { file: "restore-access", label: "Recover access to a submitted bid" },
        { file: "resend", label: "Check before replacing a link" },
        { file: "tender-details", label: "The tender’s details" },
        { file: "council-view", label: "What the council sees" },
        { file: "home", label: "The tender on home" },
      ],
    },
    {
      title: "The tender closes",
      description: "Every bid opens at once, and none can be sent or changed.",
      screens: [
        { file: "bids-opened", label: "The bids are open" },
        { file: "bid-read", label: "Reading a bid" },
        { file: "list-closed", label: "The list, closed" },
        { file: "vendor-closed", label: "The vendor’s link, after they bid" },
        { file: "vendor-no-bid", label: "The vendor’s link, with no bid" },
        { file: "link-ended", label: "A link that no longer works" },
      ],
    },
  ],
};
