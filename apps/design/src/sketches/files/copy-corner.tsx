import type { SketchInfo } from "../sketch";
import { CopyWindow } from "./parts/copy-window";

export const sketch: SketchInfo = {
  title: "Uploading a file again",
  summary:
    "The notice in the corner turns orange and shows the file you already have, with two full buttons. It stays until you answer, and the page stays usable.",
  tradeOff:
    "Hard to miss, but still at the edge of a wide window. It covers the lower part of a phone.",
  status: "mirror",
  order: 30,
};

export const Sketch = () => <CopyWindow />;
