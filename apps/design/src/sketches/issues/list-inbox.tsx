import type { SketchInfo } from "../sketch";
import { IssueInbox } from "./parts/issue-inbox";

export const sketch: SketchInfo = {
  title: "Like Gravity’s Inbox",
  summary:
    "A, in the Inbox’s layout: the list stays down the left and the open issue fills the rest, and a phone shows one at a time. Titles in bold with a red dot have news you haven’t seen, and opening one marks it read. Done is a tab, and owner, category and servicing are behind one filter button.",
  tradeOff:
    "The list is narrow even on a wide screen, and the app has to remember what each person has seen.",
  alternativesFor: "The list",
  status: "approved",
  order: 12,
};

export const Sketch = () => <IssueInbox />;
