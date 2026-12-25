import { EstateApp } from "../files/parts/estate-app";
import type { SketchInfo } from "../sketch";
import { ISSUE_EVENTS } from "./parts/issue-events";

export const sketch: SketchInfo = {
  title: "Issues in Home’s feed",
  summary:
    "Issues are rows in the day they happened, among the files: opened, updated with what was said, gone quiet, and done. A row opens its issue.",
  tradeOff:
    "What has gone quiet moves down as the days pass, so it comes back in the feed each week until someone updates it.",
  hasOwnShell: true,
  status: "mirror",
  order: 2,
};

export const Sketch = () => <EstateApp startsOn="home" feedExtra={ISSUE_EVENTS} />;
