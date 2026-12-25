import { SidePanel } from "@graffiti/ui/SidePanel";

import type { IssuePaneProps } from "./issue-parts";
import { Ticket } from "./ticket";

type IssuePanelProps = Omit<IssuePaneProps, "onBack"> & {
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
};

/** One issue over the page it was opened from. */
export const IssuePanel = ({
  issue,
  desk,
  onFoundProblem,
  onPrevious,
  onNext,
  onClose,
}: IssuePanelProps) => {
  const { number, title, visit } = issue;

  return (
    <SidePanel
      title={title}
      description={visit ? `#${number} · Regular servicing` : `#${number}`}
      stepsThrough="issue"
      onPrevious={onPrevious}
      onNext={onNext}
      onClose={onClose}
    >
      <Ticket key={number} issue={issue} desk={desk} onFoundProblem={onFoundProblem} />
    </SidePanel>
  );
};
