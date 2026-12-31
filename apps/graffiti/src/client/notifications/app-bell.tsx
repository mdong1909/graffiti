import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { NotificationsBell } from "@graffiti/shell/notifications/NotificationsBell.tsx";
import { useDocumentVisibility } from "@mantine/hooks";
import { useRouter } from "@void/react";
import { useEffect, useEffectEvent, useState } from "react";

import { getNotificationTool } from "./notification-tool";
import { useNotifications } from "./notifications-provider";

/** The header's bell. Opening it reads everything in it, and what was new stays marked until it's opened again. */
export const AppBell = () => {
  const { path } = useRouter();
  const { asks, rows, unread, hasFailed, readHere, read } = useNotifications();

  // The page it was opened on. Going anywhere else closes it and forgets the page, so coming back doesn't open it.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const [readBefore, setReadBefore] = useState(readHere);

  if (openedOn !== null && openedOn !== path) {
    setOpenedOn(null);
  }

  const isOpen = openedOn === path;

  // Also what comes in while it's open, once they're on the tab to see it.
  const isVisible = useDocumentVisibility() === "visible";
  const isReading = isOpen && isVisible && unread.length > 0;
  const onUnread = useEffectEvent(() => read(unread));

  useEffect(() => {
    if (isReading) {
      onUnread();
    }
  }, [isReading]);

  const readSinceOpened = [...readHere].flatMap(([id, rowId]) => (readBefore.has(id) ? [] : rowId));

  const onOpenChange = (opens: boolean) => {
    setOpenedOn(opens ? path : null);

    if (opens) {
      setReadBefore(readHere);
    }
  };

  return (
    <NotificationsBell
      count={unread.length}
      error={hasFailed ? "Couldn’t load your notifications. They’ll be tried again soon." : null}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      asks={
        asks?.map(({ source, ...ask }) => ({
          ...ask,
          tool: getNotificationTool(source),
        })) ?? null
      }
      notifications={
        rows?.map(({ id, source, actorName, actorImageId, unreadIds, ...row }) => ({
          ...row,
          id,
          tool: getNotificationTool(source),
          actor:
            actorName === null
              ? null
              : {
                  name: actorName,
                  avatarSrc: formatAvatarUrl(actorImageId),
                },
          newCount: unreadIds.length + readSinceOpened.filter((rowId) => rowId === id).length,
        })) ?? null
      }
    />
  );
};
