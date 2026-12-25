import { EstateApp } from "../files/parts/estate-app";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "The wordmark over a faint plan of the estate, where pressing its icon plants a tree, then a pile of pages for each kind of file that needs something from you: to sign, refused, a signer who left, ending soon, drafts, a category to check. Press one to lay its files out below. A pile of one opens its file. Under them is a card for each day: a row for what was sent, signed or refused, and one line that counts the uploads and trash and opens to list them.",
  tradeOff: "Quick to read, but an upload takes a press to see.",
  hasOwnShell: true,
  status: "mirror",
  order: 1,
};

export const Sketch = () => <EstateApp startsOn="home" />;
