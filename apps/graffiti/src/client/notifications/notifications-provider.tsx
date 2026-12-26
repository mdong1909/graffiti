import { useRefreshWhileVisible } from "@graffiti/client/useRefreshWhileVisible.ts";
import { ONE_MINUTE } from "@graffiti/shared/constants/time.ts";
import { createContext, use, useEffect, useEffectEvent, useState } from "react";
import type { ReactNode } from "react";
import { useFateClient } from "react-fate";

import type { NotificationRow } from "../../server/notifications/group-notifications";
import { NotificationsView } from "./views";

type Rows = ReadonlyArray<NotificationRow>;

/** What was read since the page loaded, with the row each was in. */
type ReadHere = ReadonlyMap<number, string>;

type NotificationsState = {
  /** The last first, or null until they've loaded. */
  rows: Rows | null;
  /** They have never loaded, and the last try failed. */
  hasFailed: boolean;
  readHere: ReadHere;
  /** Marks everything in these rows as read. */
  read: (rows: Rows) => void;
};

const NOTHING_READ: ReadHere = new Map();

const NotificationsContext = createContext<NotificationsState>({
  rows: null,
  hasFailed: false,
  readHere: NOTHING_READ,
  read: () => {},
});

type NotificationsProviderProps = {
  /** False on a page that's open to people without an account, who are told nothing. */
  isSignedIn?: boolean;
  children: ReactNode;
};

/**
 * Keeps what the person was told for the bell, the dots in the navigation and whatever is open. It loads once the page
 * is up, then each minute and when they come back to the tab.
 */
export const NotificationsProvider = ({
  isSignedIn = true,
  children,
}: NotificationsProviderProps) => {
  const fate = useFateClient();

  const [rows, setRows] = useState<Rows | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [readHere, setReadHere] = useState(NOTHING_READ);

  const load = async () => {
    if (!isSignedIn) {
      return;
    }

    await fetchRows(fate).then(
      (found) => {
        setRows(found);
        setHasFailed(false);
      },
      () => setHasFailed(true),
    );
  };

  const onStart = useEffectEvent(load);

  useEffect(() => {
    void onStart();
  }, [isSignedIn]);

  useRefreshWhileVisible(load, ONE_MINUTE);

  const read = (toRead: Rows) => {
    const entries = toRead.flatMap(({ id, unreadIds }) =>
      unreadIds.map((unreadId): [number, string] => [unreadId, id]),
    );

    setReadHere((current) => new Map([...current, ...entries]));

    // One that fails stays new on the server, so it's back with the next page load.
    fate.mutations.notifications
      .read({
        input: {
          ids: entries.map(([id]) => id),
        },
        view: NotificationsView,
      })
      .catch(() => {});
  };

  return (
    <NotificationsContext
      value={{
        // An answer that left before some were saved as read still calls them unread.
        rows:
          rows?.map((row) => ({
            ...row,
            unreadIds: row.unreadIds.filter((id) => !readHere.has(id)),
          })) ?? null,
        hasFailed: hasFailed && rows === null,
        readHere,
        read,
      }}
    >
      {children}
    </NotificationsContext>
  );
};

export const useNotifications = () => use(NotificationsContext);

/** Marks what someone was told about a thing as read while they have it open: "issue:issue_1", or null for none. */
export const useReadWhileOpen = (thingKey: string | null) => {
  const { rows, read } = useNotifications();
  const unread = rows?.filter(({ id, unreadIds }) => id === thingKey && unreadIds.length > 0) ?? [];
  const isUnread = unread.length > 0;

  const onUnread = useEffectEvent(() => read(unread));

  useEffect(() => {
    if (isUnread) {
      onUnread();
    }
  }, [isUnread, thingKey]);
};

const fetchRows = async (fate: ReturnType<typeof useFateClient>): Promise<Rows> => {
  const { notifications } = await fate.request(
    {
      notifications: {
        view: NotificationsView,
      },
    },
    {
      mode: "network-only",
    },
  );

  if (!notifications) {
    return [];
  }

  const { data } = await fate.readView(NotificationsView, notifications);

  return data.rows;
};
