import { logSpace } from "@graffiti/charts/core/axes.ts";
import { Chart } from "@graffiti/charts/core/Chart.tsx";
import type { ChartFrame } from "@graffiti/charts/core/Chart.tsx";
import { ChartRows } from "@graffiti/charts/core/ChartRows.tsx";
import type { ChartRowsLayout } from "@graffiti/charts/core/ChartRows.tsx";
import { formatElapsed } from "@graffiti/charts/core/format.ts";
import { ChartLink } from "@graffiti/charts/core/link.tsx";
import type { ChartMark } from "@graffiti/charts/core/scene.ts";
import { TimeSync } from "@graffiti/charts/core/time.tsx";
import { TimeAxis } from "@graffiti/charts/core/TimeAxis.tsx";
import { Stack, Text } from "@mantine/core";

import { Entry, Variant } from "../../Reference.tsx";

/** A repeatable stream of numbers from 0 to 1, so the demos draw the same on every load. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

interface Request {
  id: string;
  at: number;
  ms: number;
  failed: boolean;
}

const START = Date.UTC(2026, 11, 16, 14);
const HOUR = 3_600_000;

const REQUESTS: ReadonlyArray<Request> = (() => {
  const next = seeded(7);
  return Array.from({ length: 5000 }, (_, index) => {
    const ms = Math.exp(3 + next() * 2.5 + (next() > 0.97 ? 2 : 0));
    return { id: `r${index}`, at: START + next() * HOUR, ms, failed: next() > 0.985 };
  });
})();

function requestLayout(_frame: ChartFrame): ReadonlyArray<ChartMark<Request>> {
  return REQUESTS.map((request) => ({
    kind: "point",
    id: request.id,
    datum: request,
    x: request.at,
    y: logSpace(request.ms),
    r: request.failed ? 3.5 : 2.5,
    fill: request.failed ? "error" : { color: "grape" },
    opacity: request.failed ? 1 : 0.7,
  }));
}

function RequestChart({ height = 220 }: { height?: number }) {
  return (
    <Chart<Request>
      label="5,000 requests over an hour, by how long each took, on a log scale"
      summary="From 20 ms to 9 s; 75 failed."
      height={height}
      x={{
        domain: [START, START + HOUR],
        spec: { type: "time" },
        zoom: true,
        labels: 20,
        grid: true,
      }}
      y={{
        domain: [1, 4.5],
        spec: { type: "log", format: formatElapsed },
        zoom: true,
        labels: 48,
        grid: true,
      }}
      layout={requestLayout}
      describe={(request) => `${formatElapsed(request.ms)}${request.failed ? ", failed" : ""}`}
      tooltip={(request) => ({
        label: formatElapsed(request.ms),
        items: [
          { id: "id", label: "Request", value: request.id },
          ...(request.failed
            ? [{ id: "failed", label: "Failed", color: "var(--graffiti-chart-error)" }]
            : []),
        ],
      })}
      link={(request) => ({
        kind: "event",
        id: request.id,
        label: request.id,
        at: request.at,
      })}
    />
  );
}

interface LogLine {
  id: string;
  at: number;
  level: "info" | "warn" | "error";
  text: string;
}

const LOG_LINES: ReadonlyArray<LogLine> = (() => {
  const next = seeded(3);
  const words = [
    "cache miss",
    "fetched config",
    "request done",
    "retrying upstream",
    "slow query",
    "flushed queue",
  ];
  return Array.from({ length: 100_000 }, (_, index) => {
    const roll = next();
    return {
      id: `l${index}`,
      at: START + (index / 100_000) * HOUR,
      level: roll > 0.995 ? "error" : roll > 0.97 ? "warn" : "info",
      text: `${words[Math.floor(next() * words.length)] ?? ""} #${index}`,
    };
  });
})();

const logLayout: ChartRowsLayout<LogLine, LogLine> = (rows, first, frame) =>
  rows.map((line, offset) => ({
    kind: "point",
    id: line.id,
    datum: line,
    x: line.at,
    y: (first + offset + 0.5) * frame.rowHeight,
    r: 3,
    fill: line.level === "error" ? "error" : line.level === "warn" ? "slow" : { color: "gray" },
  }));

/** The core's demos: the host on its own, rows, a shared time axis, and linked charts. */
export function CoreDemos() {
  return (
    <>
      <Entry
        name="Chart"
        from="@graffiti/charts/core/Chart.tsx"
        purpose="The host every engineering chart draws through. A primitive gives it marks in data space; it draws them at the screen’s pixel density, finds the one under the pointer, zooms and pans as a transform without laying out again, moves focus between marks with the arrow keys, and reads each to screen readers. Hover for a tooltip, ⌘-scroll or pinch to zoom, drag to pan, double-click to go back."
      >
        <Variant label="5,000 requests, zooming on both axes">
          <RequestChart />
        </Variant>
      </Entry>
      <Entry
        name="ChartRows"
        from="@graffiti/charts/core/ChartRows.tsx"
        purpose="Rows of marks beside their names, for millions of log lines or thousands of spans. Only the rows on screen are laid out; names are DOM text people can select, copy, and find with the browser’s search. Click a name, or Tab to the rows and press Enter, to select its line."
      >
        <Variant label="100,000 log lines">
          <TimeSync full={{ from: START, to: START + HOUR }}>
            <ChartRows<LogLine, LogLine>
              label="100,000 log lines over an hour"
              rows={LOG_LINES}
              rowKey={(line) => line.id}
              rowHeight={22}
              maxHeight={320}
              header={<TimeAxis />}
              x={{ domain: [START, START + HOUR], spec: { type: "time" }, zoom: true, grid: true }}
              layout={logLayout}
              name={(line) => (
                <Text ff="monospace" fz="xs" truncate>
                  {line.text}
                </Text>
              )}
              nameWidth={260}
              selectableRows
              rowOf={(id) => Number(id.slice(1))}
              describe={(line) => `${line.level}: ${line.text}`}
            />
          </TimeSync>
        </Variant>
      </Entry>
      <Entry
        name="TimeAxis"
        from="@graffiti/charts/core/TimeAxis.tsx"
        purpose="One time axis for every chart inside a TimeSync: zoom one and the others follow, and the cursor shows the same moment in all."
      >
        <Variant label="two charts on one axis">
          <TimeSync full={{ from: START, to: START + HOUR }}>
            <Stack gap={4}>
              <TimeAxis />
              <RequestChart height={140} />
              <RequestChart height={140} />
            </Stack>
          </TimeSync>
        </Variant>
      </Entry>
      <Entry
        name="ChartLink"
        from="@graffiti/charts/core/link.tsx"
        purpose="Charts inside share what’s hovered and selected: pick a request in one and it lights up in the other. Each chart works alone without one."
      >
        <Variant label="select a request in either">
          <ChartLink>
            <Stack gap={4}>
              <RequestChart height={140} />
              <RequestChart height={140} />
            </Stack>
          </ChartLink>
        </Variant>
      </Entry>
    </>
  );
}
