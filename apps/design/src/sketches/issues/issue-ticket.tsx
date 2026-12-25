import { usePageQuery } from "@void/react";

import type { SketchInfo } from "../sketch";
import { IssueInbox } from "./parts/issue-inbox";
import { TicketPane } from "./parts/pane-ticket";

export const sketch: SketchInfo = {
  title: "Like Gravity’s tickets",
  summary:
    "Status, owner, due date, categories and followers are down the side, each under its name, and every file is listed before the activity.",
  tradeOff:
    "The side takes width from the conversation, and on a phone it goes over it, so the news starts lower.",
  alternativesFor: "One issue",
  status: "approved",
  order: 21,
};

/** Opens the issue the address names, as a row in Home's feed links to it. */
export const Sketch = () => {
  const { issue } = usePageQuery();
  const number = Number(issue) || 42;

  return <IssueInbox key={number} startsAt={number} pane={TicketPane} />;
};
