import { CornerNotice } from "@graffiti/ui/CornerNotice";

import type { SketchInfo } from "../sketch";
import { CopyWarning, SentNotice } from "./parts/copy-warning";
import { CopyWindow } from "./parts/copy-window";

export const sketch: SketchInfo = {
  title: "Orange card in the corner",
  summary:
    "The corner notice turns into an orange card with the file you already have and two full buttons. It stays until you answer, and the page stays usable.",
  tradeOff:
    "Hard to miss, but still at the edge of a wide window. It covers the lower part of a phone.",
  alternativesFor: "Uploading a file again",
  status: "proposed",
  order: 31,
};

export const Sketch = () => (
  <CopyWindow
    renderAnswer={(uploads, copies) =>
      copies.length > 0 ? (
        <CornerNotice isOverDialogs>
          <CopyWarning uploads={uploads} copies={copies} isFloating />
        </CornerNotice>
      ) : (
        <SentNotice uploads={uploads} />
      )
    }
  />
);
