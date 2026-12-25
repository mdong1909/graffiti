import type { SketchInfo } from "../sketch";
import { IssuesPage } from "./parts/issues-page";

export const sketch: SketchInfo = {
  title: "In columns, like Asana",
  summary:
    "The same order, one line for each issue, with the owner, due date, latest news and last update in columns. Each heading folds.",
  tradeOff: "On a phone only the titles fit, and the rest is a swipe to the side.",
  alternativesFor: "The list",
  status: "proposed",
  order: 11,
};

export const Sketch = () => <IssuesPage look="columns" />;
