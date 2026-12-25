import type { SketchInfo } from "../sketch";
import { IssueInbox } from "./parts/issue-inbox";

export const sketch: SketchInfo = {
  title: "A form",
  summary:
    "New issue opens a short form. Only the title is needed. The owner, an agent unless someone else is picked, and photos are in view, and the due date, description and categories are under More.",
  tradeOff: "A press more than typing in the list.",
  alternativesFor: "New issue",
  status: "proposed",
  order: 30,
};

export const Sketch = () => <IssueInbox hasForm />;
