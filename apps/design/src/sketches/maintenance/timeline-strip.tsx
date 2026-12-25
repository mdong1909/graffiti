import type { SketchInfo } from "../sketch";
import { MaintenancePage } from "./parts/maintenance-page";
import { TimelineStrip } from "./parts/timeline-strip";

export const sketch: SketchInfo = {
  title: "Pick a month",
  summary:
    "The year is a strip of months with a dot for each thing in it. What is overdue stays under it, then the month you pick.",
  tradeOff: "Only one month is spelled out at a time.",
  alternativesFor: "How the timeline looks",
  status: "proposed",
  order: 22,
};

export const Sketch = () => <MaintenancePage timeline={TimelineStrip} />;
