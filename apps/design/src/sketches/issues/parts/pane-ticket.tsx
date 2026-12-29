import { PaneHeader } from "@graffiti/shell/PaneHeader.tsx";
import { CopyButton } from "@graffiti/ui/CopyButton";
import { Group } from "@mantine/core";
import { ListChecksIcon, LinkSimpleIcon } from "@phosphor-icons/react";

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
        actions={
          <Group gap="xs">
            <FollowButton issue={issue} desk={desk} />
            <CopyButton
              label="Copy issue link"
              icon={LinkSimpleIcon}
              value={() => new URL(`?issue=${issue.number}`, window.location.href).href}
            />
          </Group>
        }
        back={<BackButton onClick={onBack} />}
      />
    }
  />
);
