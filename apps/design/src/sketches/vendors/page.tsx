import { VendorHistory } from "@graffiti/ui/vendors/VendorHistory";

import type { SketchInfo } from "../sketch";
import { findVendor, LIFTS_ID } from "./parts/estate-vendors";
import { SketchedComments } from "./parts/sketched-comments";
import { SketchedVendor } from "./parts/sketched-vendor";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "Laid out like gravity’s team page, in the vendor’s colour. Who to call stays in view in the side column. Beside it, who can use the app for it as a grid of people and the projects they see, then what’s open now, then what’s finished under the year it started. Last is what the estate’s own people say about it, as on gravity’s profile and team pages: comments with replies, newest first. Edit is the only button, ending everyone’s access is in the ⋯ beside it, and the panel it opens has every action.",
  tradeOff: "To see only the contracts you read down the years, as there is no filter.",
  status: "mirror",
  alternativesFor: "A vendor’s page",
  order: 10,
};

export const Sketch = () => (
  <SketchedVendor vendor={VENDOR}>
    <VendorHistory history={VENDOR.history} />
    <SketchedComments vendorName={VENDOR.name} />
  </SketchedVendor>
);

const VENDOR = findVendor(LIFTS_ID);
