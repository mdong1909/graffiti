import { findEventKind } from "../events";

/** What a post about several things calls them, "5 files", or null for one about a single thing. */
export const nameAlbum = (
  { thingId }: { thingId: string | null },
  { kind, count }: { kind: string; count: number },
) =>
  thingId === null && count > 1
    ? `${count} ${findEventKind(kind)?.definition.album ?? "things"}`
    : null;
