import { EstateApp } from "../files/parts/estate-app";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "The wordmark over a faint plan of the estate, where pressing its icon plants a tree, then a pile of pages for each kind of file that needs something from you: to sign, refused, a signer who left, ending soon, drafts. Press one to lay its files out below. A pile of one opens its file. Under them is who uploaded, sent and signed what, a line each, in a card for each day.",
  tradeOff: "Nothing is hidden or narrowed, so a busy day is a long list.",
  hasOwnShell: true,
  status: "mirror",
  order: 1,
};

export const Sketch = () => <EstateApp startsOn="home" />;
