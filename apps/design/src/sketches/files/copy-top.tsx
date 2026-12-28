import type { SketchInfo } from "../sketch";
import { CopyWarning, SentNotice, TopNotice } from "./parts/copy-warning";
import { CopyWindow } from "./parts/copy-window";

export const sketch: SketchInfo = {
  title: "Orange card at the top",
  summary:
    "The same card drops in at the top middle of the window, where you are already looking. Nothing is dimmed or blocked, and it stays until you answer.",
  tradeOff:
    "The most noticeable without stopping you, but it covers the top of the page until it is answered.",
  alternativesFor: "Uploading a file again",
  status: "proposed",
  order: 32,
};

export const Sketch = () => (
  <CopyWindow
    renderAnswer={(uploads, copies) =>
      copies.length > 0 ? (
        <TopNotice>
          <CopyWarning uploads={uploads} copies={copies} isFloating />
        </TopNotice>
      ) : (
        <SentNotice uploads={uploads} />
      )
    }
  />
);
