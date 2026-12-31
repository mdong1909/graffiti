import { useRefreshWhileVisible } from "@graffiti/client/useRefreshWhileVisible.ts";
import { ONE_MINUTE } from "@graffiti/shared/constants/time.ts";
import { withUnreadCount } from "@graffiti/shared/pageTitle.js";
import { useDocumentVisibility } from "@mantine/hooks";
import { useHead } from "@void/react";
import { createContext, use, useEffect, useEffectEvent, useState } from "react";
import type { ReactNode } from "react";
import { useFateClient } from "react-fate";

import type { AskRow, NotificationRow } from "../../server/notifications/group-notifications";
import { NotificationsIdView, NotificationsView } from "./views";

type Rows = ReadonlyArray<NotificationRow>;

type Asks = ReadonlyArray<AskRow>;

/** A row or an ask, for what reads them. */
type Told = Pick<NotificationRow, "id" | "source" | "unreadIds">;

/** What was read since the page loaded, with the row each was in. */
type ReadHere = ReadonlyMap<number, string>;

type NotificationsState = {
  /** What waits for the person, or null until it has loaded. */
  asks: Asks | null;
  /** The last first, or null until they've loaded. */
  rows: Rows | null;
  /** They have never loaded, and the last try failed. */
  hasFailed: boolean;
  readHere: ReadHere;
  /** What has something unread, asks and rows alike. */
  unread: ReadonlyArray<Told>;
  /** Marks everything in these as read. */
  read: (told: ReadonlyArray<Told>) => void;
};

const NOTHING_READ: ReadHere = new Map();

const NotificationsContext = createContext<NotificationsState>({
  asks: null,
  rows: null,
  hasFailed: false,
  readHere: NOTHING_READ,
  unread: [],
  read: () => {},
});

type NotificationsProviderProps = {
  /** False on a page that's open to people without an account, who are told nothing. */
  isSignedIn?: boolean;
  children: ReactNode;
};

/**
 * Keeps what the person was told for the bell, the dots in the navigation, the count in the tab's title and whatever is
 * open. It loads once the page is up, then each minute, in a background tab too, and when they come back to it.
 */
export const NotificationsProvider = ({
  isSignedIn = true,
  children,
}: NotificationsProviderProps) => {
  const fate = useFateClient();

  const [found, setFound] = useState<{ asks: Asks; rows: Rows } | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [readHere, setReadHere] = useState(NOTHING_READ);

  const load = async () => {
    if (!isSignedIn) {
      return;
    }

    await fetchNotifications(fate).then(
      (answer) => {
        setFound(answer);
        setHasFailed(false);
      },
      () => setHasFailed(true),
    );
  };

  const onStart = useEffectEvent(load);

  useEffect(() => {
    void onStart();
  }, [isSignedIn]);

  useRefreshWhileVisible(load, ONE_MINUTE, { alsoHidden: true });

  const read = (toRead: ReadonlyArray<Told>) => {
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
        view: NotificationsIdView,
      })
      .catch(() => {});
  };

  // An answer that left before some were saved as read still calls them unread.
  const leaveOutRead = <Each extends Told>(each: Each) => ({
    ...each,
    unreadIds: each.unreadIds.filter((id) => !readHere.has(id)),
  });
  const asks = found && found.asks.map(leaveOutRead);
  const rows = found && found.rows.map(leaveOutRead);

  const unread = [...(asks ?? []), ...(rows ?? [])].filter(({ unreadIds }) => unreadIds.length > 0);

  useHead({ titleTemplate: withUnreadCount("%s", unread.length) });

  return (
    <NotificationsContext
      value={{
        asks,
        rows,
        hasFailed: hasFailed && found === null,
        readHere,
        unread,
        read,
      }}
    >
      {children}
    </NotificationsContext>
  );
};

export const useNotifications = () => use(NotificationsContext);

/** Marks what someone was told about a thing as read while they have it open and are on the tab: "issue:issue_1", or null for none. */
export const useReadWhileOpen = (thingKey: string | null) => {
  const { asks, unread, read } = useNotifications();
  const askIds = asks?.flatMap((ask) => (ask.thingKey === thingKey ? ask.id : [])) ?? [];
  const toRead = unread.filter(({ id }) => id === thingKey || askIds.includes(id));
  const isVisible = useDocumentVisibility() === "visible";
  const isReading = isVisible && toRead.length > 0;

  const onUnread = useEffectEvent(() => read(toRead));

  useEffect(() => {
    if (isReading) {
      onUnread();
    }
  }, [isReading, thingKey]);
};

const fetchNotifications = async (
  fate: ReturnType<typeof useFateClient>,
): Promise<{ asks: Asks; rows: Rows }> => {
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
    return { asks: [], rows: [] };
  }

  const { data } = await fate.readView(NotificationsView, notifications);

  return data;
};
