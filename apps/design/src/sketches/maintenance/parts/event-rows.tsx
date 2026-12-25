import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Badge } from "@graffiti/ui/Badge";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { RowList } from "@graffiti/ui/RowList";

import { EVENT_LOOKS, formatEventDay, getEventBadge } from "./estate-equipment";
import type { TimelineEvent } from "./estate-equipment";

type EventRowsProps = {
  events: ReadonlyArray<TimelineEvent>;
  /** What comes under the title: the equipment, unless the page is about it, or the day. */
  about?: "equipment" | "day";
  onOpen?: (event: TimelineEvent) => void;
};

/** Servicing and end dates, each led by its day of the month in its state's color. */
export const EventRows = ({ events, about = "equipment", onOpen }: EventRowsProps) => (
  <RowList bordered>
    {events.map((event) => {
      const badge = getEventBadge(event);

      return (
        <ListRow
          key={event.id}
          mark={<EventMark event={event} />}
          title={event.title}
          summary={about === "day" ? formatEventDay(event) : event.about}
          time={about === "day" ? undefined : formatEventDay(event)}
          status={
            badge ? (
              <Badge tone={badge.tone} size="xs">
                {badge.label}
              </Badge>
            ) : undefined
          }
          onClick={onOpen && (() => onOpen(event))}
        />
      );
    })}
  </RowList>
);

export const EventMark = ({ event }: { event: TimelineEvent }) => (
  <Mark
    color={EVENT_LOOKS[event.state].color}
    label={`${EVENT_LOOKS[event.state].label}, ${formatEventDay(event)}`}
  >
    {formatDate(new Date(event.on), { day: "numeric", timeZone: "UTC" })}
  </Mark>
);
