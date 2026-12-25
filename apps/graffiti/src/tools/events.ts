import type { z } from "zod";

import { equipmentEvents } from "./equipment/events";
import { esignatureEvents } from "./esignature/events";
import { filesEvents } from "./files/events";
import { issuesEvents } from "./issues/events";
import { mapEvents } from "./map/events";
import { tendersEvents } from "./tenders/events";

/**
 * What each tool reports, by the tool's folder. Listed by hand because fate's client generator loads this in Node,
 * where `import.meta.glob` does not exist.
 */
export const TOOL_EVENTS = {
  equipment: equipmentEvents,
  esignature: esignatureEvents,
  files: filesEvents,
  issues: issuesEvents,
  map: mapEvents,
  tenders: tendersEvents,
};

export type ReportingTool = keyof typeof TOOL_EVENTS;

const EVENT_KINDS = {
  ...equipmentEvents.kinds,
  ...esignatureEvents.kinds,
  ...filesEvents.kinds,
  ...issuesEvents.kinds,
  ...mapEvents.kinds,
  ...tendersEvents.kinds,
};

export type EventKind = keyof typeof EVENT_KINDS;

export type EventDataOf<Kind extends EventKind> = z.infer<(typeof EVENT_KINDS)[Kind]["data"]>;

export const REPORTING_TOOLS: ReadonlyArray<ReportingTool> = [
  "equipment",
  "esignature",
  "files",
  "issues",
  "map",
  "tenders",
];

/** The tool a kind belongs to and how it reads, or null for one no tool reports any more. */
export const findEventKind = (kind: string) => {
  for (const tool of REPORTING_TOOLS) {
    const { thingType, kinds } = TOOL_EVENTS[tool];
    const definition = Object.entries(kinds).find(([name]) => name === kind)?.[1];

    if (definition) {
      return { tool, thingType, definition };
    }
  }

  return null;
};
