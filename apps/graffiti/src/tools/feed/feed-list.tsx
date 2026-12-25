import { splitByDay } from "@graffiti/shared/time/time.ts";
import { DayGroup } from "@graffiti/ui/DayGroup";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { EventLinePlaceholder } from "@graffiti/ui/EventLine";
import { LongList } from "@graffiti/ui/LongList";
import { useRowPlace } from "@graffiti/ui/rowPlace";
import { HeadingDay } from "@graffiti/ui/timePlace";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { PulseIcon } from "@phosphor-icons/react";
import { useMemo } from "react";
import type { ReactNode } from "react";

import { FILES_PATH } from "../files/paths";
import { getToolForPath } from "../registry";
import { FeedLine } from "./feed-line";
import type { FeedEventRow } from "./views";

type FeedListProps = {
  /** The latest first. */
  events: ReadonlyArray<FeedEventRow>;
  /** Loads the events before these; null once there are none. */
  loadMore: (() => Promise<void>) | null;
};

/** What happened, a line each, in a card for each day. Earlier events load as the end comes near. */
export const FeedList = ({ events, loadMore }: FeedListProps) => {
  const { timeZone } = useTimeClock();

  const days = useMemo(
    () =>
      splitByDay(events, ({ at }) => at, timeZone).map(({ day, at, items }) => ({
        id: day ?? "",
        rows: items.length,
        at,
      })),
    [events, timeZone],
  );

  if (events.length === 0) {
    return (
      <EmptyNote icon={PulseIcon} bordered>
        Nothing has happened here yet
      </EmptyNote>
    );
  }

  return (
    <LongList
      label="Activity"
      rows={events}
      rowKey={({ id }) => String(id)}
      typicalHeight={30}
      bordered
      divided={false}
      groups={days}
      groupHeading={({ id }) => (
        <DayGroup at={days.find((day) => day.id === id)?.at ?? null} heading={2} />
      )}
      loadAfter={loadMore}
      placeholder={{
        rows: 3,
        row: (
          <li>
            <EventLinePlaceholder />
          </li>
        ),
      }}
    >
      {(event) => {
        // Signing has no pages of its own: a contract opens on its file.
        const tool = getToolForPath(`/${event.tool}`) ?? getToolForPath(FILES_PATH);

        return (
          tool && (
            <FeedRow>
              <HeadingDay value={event.at}>
                <FeedLine event={event} tool={tool} />
              </HeadingDay>
            </FeedRow>
          )
        );
      }}
    </LongList>
  );
};

const FeedRow = ({ children }: { children: ReactNode }) => <li {...useRowPlace()}>{children}</li>;
