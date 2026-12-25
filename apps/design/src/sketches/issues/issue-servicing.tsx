import type { SketchInfo } from "../sketch";
import { IssueInbox } from "./parts/issue-inbox";

export const sketch: SketchInfo = {
  title: "A servicing issue",
  summary:
    "The schedule opened it. Every item starts ticked and the date is today, so a visit that went as planned is one press. Untick what wasn’t done and it stays to do. Found a problem opens a new issue about the same equipment.",
  tradeOff:
    "Ticked to start with means someone can record an item that wasn’t done without noticing.",
  status: "proposed",
  order: 25,
};

export const Sketch = () => <IssueInbox startsAt={44} />;
