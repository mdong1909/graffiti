import type { ShownNotification } from "@graffiti/shell/notifications/NotificationRow.tsx";
import { NotificationsBell } from "@graffiti/shell/notifications/NotificationsBell.tsx";
import { useNow } from "@graffiti/ui/TimeProvider";
import { useState } from "react";

import { TOOLS } from "../../../tools";

type EstateBellProps = {
  notifications?: ReadonlyArray<EstateNotification>;
  onRead?: () => void;
};

/** The app's bell with made-up news. Opening it clears the count, and what was new stays marked until it's opened again. */
export const EstateBell = ({ notifications = NEWS, onRead }: EstateBellProps) => {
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
      count={timesOpened === 0 ? notifications.filter(({ newCount }) => newCount > 0).length : 0}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      notifications={notifications.map(({ slug, minutesAgo, ...notification }) => ({
        ...notification,
        tool: getTool(slug),
        at: (now ?? 0) - minutesAgo * 60_000,
        newCount: timesOpened > 1 ? 0 : notification.newCount,
      }))}
    />
  );
};

export type EstateNotification = Omit<ShownNotification, "tool" | "at"> & {
  /** The tool it's from. */
  slug: string;
  minutesAgo: number;
};

const getTool = (slug: string) => TOOLS.find((tool) => tool.slug === slug) ?? TOOLS[0];

export const NEWS: ReadonlyArray<EstateNotification> = [
  {
    id: "issue:gate",
    slug: "issues",
    actor: { name: "Agent Example" },
    sentence: "{actor} commented on {target}",
    title: "Car park gate won’t close",
    detail: "The contractor comes on Tuesday with a new motor.",
    href: "/tools/issues",
    minutesAgo: 4,
    newCount: 5,
  },
  {
    id: "contract:lift",
    slug: "files",
    actor: null,
    sentence: "It’s your turn to sign {target}",
    title: "Lift maintenance 2027",
    detail: null,
    href: "/tools/files",
    minutesAgo: 42,
    newCount: 1,
  },
  {
    id: "tender:garden",
    slug: "tenders",
    actor: null,
    sentence: "A sealed bid came in for {target}",
    title: "Landscaping",
    detail: null,
    href: "/tools/tenders",
    minutesAgo: 180,
    newCount: 1,
  },
  {
    id: "post:minutes",
    slug: "feed",
    actor: { name: "Namey McFakerson" },
    sentence: "{actor} reacted 🎉 to {target}",
    title: "Council minutes",
    detail: null,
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
    detail: "The price should include GST.",
    href: "/tools/files",
    minutesAgo: 60 * 24 * 3,
    newCount: 0,
  },
];
