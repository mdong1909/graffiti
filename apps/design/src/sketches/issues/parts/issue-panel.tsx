import { SidePanel } from "@graffiti/ui/SidePanel";

import { Composer } from "./composer";
import type { IssuePaneProps } from "./issue-parts";
import { TicketBody } from "./ticket-body";

import classes from "./issues.module.css";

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
      <div className={classes.paneScroll}>
        <div key={number} className={classes.ticket} data-untitled>
          <TicketBody issue={issue} desk={desk} onFoundProblem={onFoundProblem} canFollow />
        </div>
      </div>

      <div className={classes.paneFoot}>
        <Composer key={number} onSend={(text, files) => desk.comment(number, text, files)} />
      </div>
    </SidePanel>
  );
};
