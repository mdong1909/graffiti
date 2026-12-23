import { TraceWaterfall } from "@graffiti/charts/trace-waterfall/TraceWaterfall.tsx";
import type { TraceSpan } from "@graffiti/charts/trace-waterfall/TraceWaterfall.tsx";
import type { Action } from "@graffiti/ui/actions";
import {
  FireIcon,
  FlowArrowIcon,
  ListMagnifyingGlassIcon,
  TreeStructureIcon,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import {
  SERVICES,
  TRACE_ID,
  TRACE_SPANS,
  TRACE_START,
  buildBigTrace,
} from "./traceWaterfallData.ts";

/** A span's links: its log lines, and its profile for the Worker's own spans. */
function spanLinks(span: TraceSpan): ReadonlyArray<Action> {
  return [
    {
      group: "open",
      label: "Show its log lines",
      icon: ListMagnifyingGlassIcon,
      href: "#entry-logviewer",
    },
    ...(span.service === "worker"
      ? [
          {
            group: "open",
            label: "Open its profile",
            icon: FireIcon,
            href: "#entry-flamechart",
          } satisfies Action,
        ]
      : []),
  ];
}

/** Every import's spans, folded under it, so the big trace opens as 600 rows. */
function importsOf(spans: ReadonlyArray<TraceSpan>): ReadonlyArray<string> {
  return spans.flatMap((span) => (span.parent === "b0" ? [span.id] : []));
}

/** The page's request, with the big trace a menu item away, as the sketch has it. */
function PageRequest() {
  const [big, setBig] = useState(false);
  const bigTrace = useMemo(() => (big ? buildBigTrace() : []), [big]);
  return (
    <TraceWaterfall
      key={big ? "big" : "page"}
      spans={big ? bigTrace : TRACE_SPANS}
      services={SERVICES}
      traceId={TRACE_ID}
      startedAt={TRACE_START}
      initialSelected={big ? null : "s21"}
      card={{ title: big ? "POST /imports/:import" : "GET /threads/:thread" }}
      initialCollapsed={big ? importsOf(bigTrace) : undefined}
      actions={spanLinks}
      chartActions={() => [
        big
          ? {
              group: "other",
              label: "Back to the thread page request",
              icon: FlowArrowIcon,
              onSelect: () => setBig(false),
            }
          : {
              group: "other",
              label: "Load a 12,000-span trace",
              icon: TreeStructureIcon,
              onSelect: () => setBig(true),
            },
      ]}
    />
  );
}

function BigTrace() {
  const spans = useMemo(() => buildBigTrace(), []);
  return (
    <TraceWaterfall
      spans={spans}
      services={SERVICES}
      traceId={TRACE_ID}
      card={{ title: "POST /imports/:import" }}
      initialCollapsed={importsOf(spans)}
      detail={false}
    />
  );
}

/** The trace waterfall demo, on made-up data. */
export function TraceWaterfallDemo() {
  return (
    <Entry
      name="TraceWaterfall"
      from="@graffiti/charts/trace-waterfall/TraceWaterfall.tsx"
      purpose="A trace as a waterfall: a row per span under its parent, on an elapsed time axis, with the selected span’s detail beside it. The critical path is on by default, color follows service, duration, or self time, and failed spans are always red. Span names are text you can select and copy. ↑ and ↓ move between spans, ← and → collapse and expand, Enter zooms to one, and every span has a right-click menu. Only the rows on screen are drawn, so a trace of 12,000 spans scrolls like one of 30."
      wide
    >
      <Variant label="a page’s request, with a 12,000-span trace in its ⋯ menu">
        <PageRequest />
      </Variant>
      <Variant label="12,000 spans, each import folded">
        <BigTrace />
      </Variant>
    </Entry>
  );
}
