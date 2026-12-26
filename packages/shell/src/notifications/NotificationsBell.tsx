import { ControlNote } from "@graffiti/ui/ControlNote";
import { Placeholder } from "@graffiti/ui/loading/Placeholder";
import { PopoverPanel } from "@graffiti/ui/PopoverPanel";
import { RowList } from "@graffiti/ui/RowList";
import { ActionIcon, Box, Text } from "@mantine/core";
import { useId } from "react";
import type { MouseEvent } from "react";

import { BellFace } from "../BellFace.tsx";
import { AskCard, NotificationRow } from "./NotificationRow.tsx";
import type { ShownAsk, ShownNotification } from "./NotificationRow.tsx";

import classes from "./NotificationsBell.module.css";

type NotificationsBellProps = {
  /** How many of them are new. */
  count: number;
  /** What waits for the person, or null while it loads. */
  asks: ReadonlyArray<ShownAsk> | null;
  /** The last first, or null while they load. */
  notifications: ReadonlyArray<ShownNotification> | null;
  /** Shown over them: they couldn't be loaded. */
  error?: string | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

/**
 * The bell in the header: how many things have news for the person, and a list of them, in a sheet on a phone. What
 * waits for them comes first, a card each, and stays until it's done. Opening something closes the list.
 */
export const NotificationsBell = ({
  count,
  asks,
  notifications,
  error,
  isOpen,
  onOpenChange,
}: NotificationsBellProps) => {
  const isLoading = asks === null || notifications === null;
  const hasAsks = asks !== null && asks.length > 0;
  const hasNews = notifications !== null && notifications.length > 0;
  const asksId = useId();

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
      width={380}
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

      {isLoading && !error && (
        <Placeholder>
          <RowList variant="menu" placeholder={{ rows: 3, mark: 20, summary: false, time: true }} />
        </Placeholder>
      )}

      {!isLoading && !hasAsks && !hasNews && (
        <Text size="xs" c="dimmed" px="sm" py={6}>
          Nothing new.
        </Text>
      )}

      {(hasAsks || hasNews) && (
        <div className={classes.scroll} onClick={closeOnLink}>
          {hasAsks && (
            <section aria-labelledby={asksId}>
              <h3 id={asksId} className={classes.heading}>
                Needs you
              </h3>
              <ul className={classes.asks}>
                {asks.map((ask) => (
                  <AskCard key={ask.id} ask={ask} />
                ))}
              </ul>
            </section>
          )}

          {hasNews && (
            <section aria-label="Updates">
              {hasAsks && <h3 className={classes.heading}>Updates</h3>}
              <ul className={classes.rows}>
                {notifications.map((notification) => (
                  <NotificationRow key={notification.id} notification={notification} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </PopoverPanel>
  );
};
