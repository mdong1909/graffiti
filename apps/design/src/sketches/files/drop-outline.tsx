import type { SketchInfo } from "../sketch";
import { DropIcon } from "./parts/drop-icon";
import type { Drop } from "./parts/drop-window";
import { DropWindow, getDropLabel } from "./parts/drop-window";

import classes from "./drop-outline.module.css";

export const sketch: SketchInfo = {
  title: "Drag and drop",
  summary:
    "Closest to Google Drive: the page stays readable under a light tint and an outline, with the message in a pill at the bottom. A drop works on every page, and a notice in the corner says how far the files are.",
  tradeOff: "Calm and familiar, but the message is easier to miss on a big screen.",
  status: "mirror",
  order: 21,
};

export const Sketch = () => <DropWindow renderOver={(drop) => <Outline drop={drop} />} />;

const Outline = ({ drop }: { drop: Drop }) => (
  <div className={classes.outline} data-state={drop.state}>
    <div className={classes.pill} role="status">
      <DropIcon state={drop.state} size={18} />
      {getDropLabel(drop)}
    </div>
  </div>
);
