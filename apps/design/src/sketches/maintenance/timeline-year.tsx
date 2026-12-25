import type { SketchInfo } from "../sketch";
import { MaintenancePage } from "./parts/maintenance-page";
import { TimelineYear } from "./parts/timeline-year";

export const sketch: SketchInfo = {
  title: "The year as a chart",
  summary:
    "A row for each kind of servicing and a column for each month, with contracts and warranties under them. A gap or a red square stands out.",
  tradeOff: "On a phone two or three months fit at a time, and the rest is a swipe to the side.",
  alternativesFor: "How the timeline looks",
  status: "proposed",
  order: 21,
};

export const Sketch = () => <MaintenancePage timeline={TimelineYear} />;
