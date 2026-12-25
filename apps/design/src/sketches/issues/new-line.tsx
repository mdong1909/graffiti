import type { SketchInfo } from "../sketch";
import { IssueInbox } from "./parts/issue-inbox";

export const sketch: SketchInfo = {
  title: "Typed in the list",
  summary:
    "A line at the top of the list, as in Asana: type a title, press Enter, and type the next one. It goes to the agent picked in the estate settings, and everything else is added by opening it.",
  tradeOff:
    "It takes a line on every visit, and an issue that isn’t the agent’s has to be opened to give it to someone else.",
  alternativesFor: "New issue",
  status: "approved",
  order: 31,
};

export const Sketch = () => <IssueInbox />;
