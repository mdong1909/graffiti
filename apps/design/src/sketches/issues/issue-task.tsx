import { usePageQuery } from "@void/react";

import type { SketchInfo } from "../sketch";
import { IssueInbox } from "./parts/issue-inbox";
import { TaskPane } from "./parts/pane-task";

export const sketch: SketchInfo = {
  title: "Like Asana’s tasks",
  summary:
    "Mark complete is first, then a row for each field, as Asana lays out a task. Comments show alone, with everything else that happened behind All activity, and followers are under the box for an update.",
  tradeOff: "The rows take the most height, so the comments start lowest of the three.",
  alternativesFor: "One issue",
  status: "proposed",
  order: 22,
};

/** Opens the issue the address names, as a row in Home's feed links to it. */
export const Sketch = () => {
  const { issue } = usePageQuery();
  const number = Number(issue) || 42;

  return <IssueInbox key={number} startsAt={number} pane={TaskPane} />;
};
