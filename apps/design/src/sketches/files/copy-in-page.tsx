import type { SketchInfo } from "../sketch";
import { CopyWarning, SentNotice } from "./parts/copy-warning";
import { CopyWindow } from "./parts/copy-window";

export const sketch: SketchInfo = {
  title: "Above your files",
  summary:
    "The card sits in the page above the files and pushes them down, so it covers nothing. It stays until you answer.",
  tradeOff:
    "Calm and clear, but only seen on Files: uploading from another page, or scrolled down, would need the corner notice too.",
  alternativesFor: "Uploading a file again",
  status: "proposed",
  order: 33,
};

export const Sketch = () => (
  <CopyWindow
    renderInPage={(uploads, copies) =>
      copies.length > 0 && <CopyWarning uploads={uploads} copies={copies} />
    }
    renderAnswer={(uploads, copies) => copies.length === 0 && <SentNotice uploads={uploads} />}
  />
);
