import { PaneHeader } from "@graffiti/shell/PaneHeader.tsx";
import { ListChecksIcon } from "@phosphor-icons/react";

import { BackButton, FollowButton } from "./issue-parts";
import type { IssuePaneProps } from "./issue-parts";
import { Ticket } from "./ticket";

/** One issue beside the list. */
export const TicketPane = ({ issue, desk, onBack }: IssuePaneProps) => (
  <Ticket
    issue={issue}
    desk={desk}
    header={
      <PaneHeader
        icon={ListChecksIcon}
        color="indigo"
        title={`#${issue.number}`}
        actions={<FollowButton issue={issue} desk={desk} />}
        back={<BackButton onClick={onBack} />}
      />
    }
  />
);
