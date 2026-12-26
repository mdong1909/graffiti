import type {
  ShownAsk,
  ShownNotification,
} from "@graffiti/shell/notifications/NotificationRow.tsx";
import { NotificationsBell } from "@graffiti/shell/notifications/NotificationsBell.tsx";
import { useNow } from "@graffiti/ui/TimeProvider";
import { useState } from "react";

import { TOOLS } from "../../../tools";

type EstateBellProps = {
  asks?: ReadonlyArray<EstateAsk>;
  notifications?: ReadonlyArray<EstateNotification>;
  onRead?: () => void;
};

/** The app's bell with made-up news. Opening it clears the count, and what was new stays marked until it's opened again. */
export const EstateBell = ({ asks = ASKS, notifications = NEWS, onRead }: EstateBellProps) => {
  const now = useNow();
  const [isOpen, setIsOpen] = useState(false);
  const [timesOpened, setTimesOpened] = useState(0);

  const onOpenChange = (opens: boolean) => {
    setIsOpen(opens);

    if (opens) {
      setTimesOpened(timesOpened + 1);
      onRead?.();
    }
  };

  return (
    <NotificationsBell
      count={
        timesOpened === 0
          ? [...asks, ...notifications].filter(({ newCount }) => newCount > 0).length
          : 0
      }
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      asks={asks.map(({ slug, ...ask }) => ({
        ...ask,
        tool: getTool(slug),
      }))}
      notifications={notifications.map(({ slug, minutesAgo, ...notification }) => ({
        ...notification,
        tool: getTool(slug),
        at: (now ?? 0) - minutesAgo * 60_000,
        newCount: timesOpened > 1 ? 0 : notification.newCount,
      }))}
    />
  );
};

export type EstateAsk = Omit<ShownAsk, "tool"> & {
  /** The tool it's from. */
  slug: string;
  newCount: number;
};

export type EstateNotification = Omit<ShownNotification, "tool" | "at"> & {
  /** The tool it's from. */
  slug: string;
  minutesAgo: number;
};

const getTool = (slug: string) => TOOLS.find((tool) => tool.slug === slug) ?? TOOLS[0];

export const ASKS: ReadonlyArray<EstateAsk> = [
  {
    id: "contract:lift",
    slug: "files",
    title: "Lift maintenance 2027",
    reason: "Your turn to sign",
    action: "Sign",
    href: "/tools/files",
    newCount: 1,
  },
];

export const NEWS: ReadonlyArray<EstateNotification> = [
  {
    id: "issue:gate",
    slug: "issues",
    actor: { name: "Agent Example" },
    sentence: "{actor} commented on {target}",
    title: "Car park gate won’t close",
    href: "/tools/issues",
    minutesAgo: 4,
    newCount: 5,
  },
  {
    id: "tender:garden",
    slug: "tenders",
    actor: null,
    sentence: "A sealed bid came in for {target}",
    title: "Landscaping",
    href: "/tools/tenders",
    minutesAgo: 180,
    newCount: 1,
  },
  {
    id: "issue:lights",
    slug: "issues",
    actor: { name: "Namey McFakerson" },
    sentence: "{actor} gave you {target}",
    title: "Lights flicker on the third floor landing of Block B",
    href: "/tools/issues",
    minutesAgo: 60 * 7,
    newCount: 0,
  },
  {
    id: "post:minutes",
    slug: "feed",
    actor: { name: "Namey McFakerson" },
    sentence: "{actor} reacted 🎉 to {target}",
    title: "Council minutes",
    href: "/tools/feed",
    minutesAgo: 60 * 26,
    newCount: 0,
  },
  {
    id: "contract:pump",
    slug: "files",
    actor: { name: "Casey Vendor" },
    sentence: "{actor} refused to sign {target}",
    title: "Pump room repairs",
    href: "/tools/files",
    minutesAgo: 60 * 24 * 3,
    newCount: 0,
  },
];
