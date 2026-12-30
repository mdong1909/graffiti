import { EstateApp } from "../files/parts/estate-app";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "The wordmark over a faint plan of the estate, where pressing its icon plants a tree and pulling down anywhere on a phone at the top of the feed opens the arch into a flowering planter that stays a moment after release only at full bloom, then snaps back, then what happened as posts. Each is a card with a picture from edge to edge, what it’s about and where that stands, a row of reactions, and comments in bubbles, each with reactions of its own. A comment moves its post to the top. A post’s file opens in the panel at once, and its Details tab waits for the rest, or offers another try when that didn’t load, as for the lift inspection report. A pill says how many posts are new, and goes to the line where you left off. The snap back after a full pull clears both, and gets any posts that came since.",
  tradeOff: "About two posts fit on a screen.",
  hasOwnShell: true,
  status: "mirror",
  order: 1,
};

export const Sketch = () => <EstateApp startsOn="home" />;
