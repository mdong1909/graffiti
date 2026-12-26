import { ControlNote } from "@graffiti/ui/ControlNote";
import { Placeholder } from "@graffiti/ui/loading/Placeholder";
import { PopoverPanel } from "@graffiti/ui/PopoverPanel";
import { RowList } from "@graffiti/ui/RowList";
import { ActionIcon, Box, Text } from "@mantine/core";
import type { MouseEvent } from "react";

import { BellFace } from "../BellFace.tsx";
import { NotificationRow } from "./NotificationRow.tsx";
import type { ShownNotification } from "./NotificationRow.tsx";

import classes from "./NotificationsBell.module.css";

type NotificationsBellProps = {
  /** How many of them are new. */
  count: number;
  /** The last first, or null while they load. */
  notifications: ReadonlyArray<ShownNotification> | null;
  /** Shown over them: they couldn't be loaded. */
  error?: string | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

/**
 * The bell in the header: how many things have news for the person, and a list of them, in a sheet on a phone. A row
 * opens what it's about and closes the list.
 */
export const NotificationsBell = ({
  count,
  notifications,
  error,
  isOpen,
  onOpenChange,
}: NotificationsBellProps) => {
  const closeOnLink = (event: MouseEvent) => {
    const opensElsewhere = event.metaKey || event.ctrlKey || event.shiftKey;

    if (!opensElsewhere && event.target instanceof Element && event.target.closest("a")) {
      onOpenChange(false);
    }
  };

  return (
    <PopoverPanel
      label="Notifications"
      title="Notifications"
      position="bottom-end"
      offset={8}
      opened={isOpen}
      onChange={onOpenChange}
      target={
        <ActionIcon
          variant={isOpen ? "light" : "subtle"}
          color="gray"
          size={32}
          radius="md"
          aria-expanded={isOpen}
          onClick={() => onOpenChange(!isOpen)}
        >
          <BellFace count={count} opened={isOpen} />
        </ActionIcon>
      }
    >
      {error && (
        <Box px="sm" py={6}>
          <ControlNote size="xs">{error}</ControlNote>
        </Box>
      )}

      {notifications === null && !error && (
        <Placeholder>
          <RowList variant="menu" className={classes.list} placeholder={{ rows: 3, time: true }} />
        </Placeholder>
      )}

      {notifications?.length === 0 && (
        <Text size="xs" c="dimmed" px="sm" py={6}>
          Nothing new.
        </Text>
      )}

      {notifications !== null && notifications.length > 0 && (
        <RowList variant="menu" className={classes.list} onClick={closeOnLink}>
          {notifications.map((notification) => (
            <NotificationRow key={notification.id} notification={notification} />
          ))}
        </RowList>
      )}
    </PopoverPanel>
  );
};
