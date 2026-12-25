import { PaneHeader } from "@graffiti/shell/PaneHeader.tsx";
import { Group } from "@mantine/core";
import { ListChecksIcon } from "@phosphor-icons/react";

import { BackButton, FollowButton } from "./issue-parts";
import type { IssuePaneProps } from "./issue-parts";
import { LinkButton } from "./link-button";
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
        actions={
          <Group gap="xs">
            <FollowButton issue={issue} desk={desk} />
            <LinkButton issue={issue} desk={desk} />
          </Group>
        }
        back={<BackButton onClick={onBack} />}
      />
    }
  />
);
