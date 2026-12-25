import { splitByDay } from "@graffiti/shared/time/time.ts";
import { DayGroup } from "@graffiti/ui/DayGroup";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { PulseIcon } from "@phosphor-icons/react";

import { FILES_PATH } from "../files/paths";
import { getToolForPath } from "../registry";
import { FeedLine } from "./feed-line";
import type { FeedEventRow } from "./views";

import classes from "./feed-list.module.css";

type FeedListProps = {
  /** The latest first. */
  events: ReadonlyArray<FeedEventRow>;
  pages: {
    page: number;
    perPage: number;
    total: number;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
  };
};

/** What happened, a line each, under the day it happened. */
export const FeedList = ({ events, pages }: FeedListProps) => {
  const { timeZone } = useTimeClock();

  if (events.length === 0) {
    return (
      <EmptyNote icon={PulseIcon} bordered>
        Nothing has happened here yet
      </EmptyNote>
    );
  }

  return (
    <div>
      <ul className={classes.list}>
        {splitByDay(events, ({ at }) => at, timeZone).map(({ day, at, items }) => (
          <DayGroup key={day} at={at}>
            {items.map((event) => {
              // Signing has no pages of its own: a contract opens on its file.
              const tool = getToolForPath(`/${event.tool}`) ?? getToolForPath(FILES_PATH);

              return (
                tool && (
                  <li key={event.id} className={classes.row}>
                    <FeedLine event={event} tool={tool} />
                  </li>
                )
              );
            })}
          </DayGroup>
        ))}
      </ul>
      <TablePages {...pages} />
    </div>
  );
};
