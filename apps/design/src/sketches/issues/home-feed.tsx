import { EstateApp } from "../files/parts/estate-app";
import type { SketchInfo } from "../sketch";
import { ISSUE_EVENTS } from "./parts/issue-events";

export const sketch: SketchInfo = {
  title: "In the feed",
  summary:
    "Issues are rows in the day they happened, among the files: opened, updated with what was said, gone quiet, overdue servicing, and done. A row opens its issue.",
  tradeOff:
    "What has gone quiet moves down as the days pass, so it comes back in the feed each week until someone updates it.",
  alternativesFor: "Issues on Home",
  hasOwnShell: true,
  status: "approved",
  order: 40,
};

export const Sketch = () => <EstateApp startsOn="home" feedExtra={ISSUE_EVENTS} />;
