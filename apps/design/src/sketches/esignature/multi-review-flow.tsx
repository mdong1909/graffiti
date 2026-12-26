import { FlowGallery } from "../../flows/flow-gallery";
import type { UserFlow } from "../../flows/user-flow";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "Three signers",
  summary: "A council member and two guests sign one agreement with nine fields.",
  tradeOff: "Captured on December 27, 2026. The addresses and sample agreement are for testing.",
  status: "mirror",
  order: 12,
};

export const Sketch = () => <FlowGallery flow={FLOW} />;

const FLOW: UserFlow = {
  slug: "multi-review",
  title: "Three signers",
  stages: [
    {
      title: "Prepare the request",
      description: "Alex invites Sam, Jordan and Maya.",
      screens: [
        { file: "signers", label: "Check the three addresses" },
        { file: "placed", label: "Assign signatures, initials and automatic dates" },
        { file: "send", label: "Check each signer’s fields before sending" },
      ],
    },
    {
      title: "Sign with an account",
      description: "Sam opens the link and signs in with a council account.",
      screens: [
        { file: "auth", label: "Sign in to open the agreement" },
        { file: "waiting", label: "Wait for the other two signatures" },
      ],
    },
    {
      title: "Sign as a guest",
      description: "Jordan reviews the signature. Maya signs last on a phone.",
      screens: [
        { file: "guest", label: "Open the contract from the email" },
        { file: "review", label: "Check the email address and signature" },
        { file: "done", label: "Download the signed PDF" },
        { file: "receipt", label: "Open the completion email" },
      ],
    },
    {
      title: "Check the record",
      description: "Alex opens the completed agreement.",
      screens: [{ file: "history", label: "Check recipients and open the audit history" }],
    },
  ],
};
