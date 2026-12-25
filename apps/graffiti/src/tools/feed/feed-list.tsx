import { DayDigest } from "@graffiti/ui/DayDigest";
import type { DigestEvent } from "@graffiti/ui/DayDigest";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { PulseIcon } from "@phosphor-icons/react";
import { useMemo } from "react";

import { findEventLook } from "./event-looks";
import type { FeedEventRow } from "./views";

type FeedListProps = {
  /** The latest first. */
  events: ReadonlyArray<FeedEventRow>;
  /** Loads the events before these; null once there are none. */
  loadMore: (() => Promise<void>) | null;
};

/** What happened, digested by day. */
export const FeedList = ({ events, loadMore }: FeedListProps) => {
  const digested = useMemo(() => events.map(toDigestEvent), [events]);

  if (events.length === 0) {
    return (
      <EmptyNote icon={PulseIcon} bordered>
        Nothing has happened here yet
      </EmptyNote>
    );
  }

  return <DayDigest label="Activity" events={digested} loadMore={loadMore} />;
};

/** An event with its look. */
export const toDigestEvent = (event: FeedEventRow): DigestEvent => {
  const { id, kind, actorName, title, sentence, detail, href, at } = event;
  const look = findEventLook(kind);

  return {
    id: String(id),
    at,
    actorName,
    title,
    sentence,
    detail,
    href,
    icon: look?.icon ?? PulseIcon,
    color: look?.color ?? "gray",
    state: look?.state ?? null,
    routine: look?.routine ?? null,
  };
};
