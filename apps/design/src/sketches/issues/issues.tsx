import { usePageQuery } from "@void/react";

import type { SketchInfo } from "../sketch";
import { IssueInbox } from "./parts/issue-inbox";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "The issues page as it is now: the list down the left with a line for a new one, and the open issue beside it with its facts down the side. A file dropped anywhere goes on the open issue. A phone shows one at a time.",
  tradeOff:
    "The list is narrow even on a wide screen, and the open issue’s facts take width from what was said about it.",
  status: "mirror",
  order: 1,
};

/** Opens the issue the address names, as a row in Home's feed links to it. */
export const Sketch = () => {
  const { issue } = usePageQuery();
  const number = Number(issue) || 42;

  return <IssueInbox key={number} startsAt={number} />;
};
