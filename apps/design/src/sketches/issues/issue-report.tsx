import { usePageQuery } from "@void/react";

import type { SketchInfo } from "../sketch";
import { IssueInbox } from "./parts/issue-inbox";
import { ReportPane } from "./parts/pane-report";

export const sketch: SketchInfo = {
  title: "Like Gravity’s reports",
  summary:
    "It reads from the top like a post: the title, one line with who has it, when it’s due and who follows it, then the conversation. Status is in the bar over it.",
  tradeOff:
    "Each photo and PDF is only where it was posted, so finding an old one takes scrolling.",
  alternativesFor: "One issue",
  status: "proposed",
  order: 20,
};

/** Opens the issue the address names, as a row in Home's feed links to it. */
export const Sketch = () => {
  const { issue } = usePageQuery();
  const number = Number(issue) || 42;

  return <IssueInbox key={number} startsAt={number} pane={ReportPane} />;
};
