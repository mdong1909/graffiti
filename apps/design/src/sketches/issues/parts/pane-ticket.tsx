import { PaneHeader } from "@graffiti/shell/PaneHeader.tsx";
import { Title } from "@mantine/core";
import { ArrowsClockwiseIcon, ListChecksIcon } from "@phosphor-icons/react";

import { Composer } from "./composer";
import { BackButton, FollowButton } from "./issue-parts";
import type { IssuePaneProps } from "./issue-parts";
import { TicketBody } from "./ticket-body";

import classes from "./issues.module.css";

/** One issue with its facts down the side, over the text where there's no room. */
export const TicketPane = ({ issue, desk, onFoundProblem, onBack }: IssuePaneProps) => {
  const { number, title, visit } = issue;

  return (
    <article className={classes.pane} aria-label={title}>
      <PaneHeader
        icon={visit ? ArrowsClockwiseIcon : ListChecksIcon}
        color="indigo"
        title={visit ? `#${number} · Regular servicing` : `#${number}`}
        actions={<FollowButton issue={issue} desk={desk} />}
        back={<BackButton onClick={onBack} />}
      />

      <div className={classes.paneScroll}>
        <div className={classes.ticket}>
          <Title order={2} size="h2" className={classes.ticketTitle}>
            {title}
          </Title>

          <TicketBody issue={issue} desk={desk} onFoundProblem={onFoundProblem} />
        </div>
      </div>

      <div className={classes.paneFoot}>
        <Composer onSend={(text, sent) => desk.comment(number, text, sent)} />
      </div>
    </article>
  );
};
