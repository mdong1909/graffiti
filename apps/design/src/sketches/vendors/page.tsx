import { VendorHistory } from "@graffiti/ui/vendors/VendorHistory";

import type { SketchInfo } from "../sketch";
import { findVendor, LIFTS_ID } from "./parts/estate-vendors";
import { SketchedVendor } from "./parts/sketched-vendor";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "Laid out like gravity’s team page, in the vendor’s colour. Who to call stays in view in the side column. Beside it, who can use the app for it as a grid of people and the projects they see, then what’s open now, then what’s finished under the year it started. Edit is the only button, ending everyone’s access is in the ⋯ beside it, and archiving, deleting and merging by hand are in it.",
  tradeOff: "To see only the contracts you read down the years, as there is no filter.",
  status: "mirror",
  alternativesFor: "A vendor’s page",
  order: 10,
};

export const Sketch = () => (
  <SketchedVendor vendor={VENDOR}>
    <VendorHistory history={VENDOR.history} />
  </SketchedVendor>
);

const VENDOR = findVendor(LIFTS_ID);
