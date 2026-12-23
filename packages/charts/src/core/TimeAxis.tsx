import { hourLabel } from "@graffiti/shared/time/time.ts";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { ActionIcon, Tooltip } from "@mantine/core";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import type { CSSProperties, PointerEvent, ReactElement } from "react";

import { axisTicks } from "./axes.ts";
import { useElementWidth } from "./canvas.ts";
import { formatElapsed } from "./format.ts";
import { useTimeCursor, useTimeSync } from "./time.tsx";
import type { TimeSyncValue } from "./time.tsx";

const LABEL: CSSProperties = {
  position: "absolute",
  top: 4,
  whiteSpace: "nowrap",
  fontSize: "var(--graffiti-chart-font-size)",
  color: "var(--graffiti-chart-axis)",
  fontVariantNumeric: "tabular-nums",
  userSelect: "none",
};

const CURSOR: CSSProperties = {
  ...LABEL,
  top: 2,
  padding: "1px 6px",
  background: "var(--graffiti-chart-cursor-label)",
  color: "var(--graffiti-chart-cursor-label-ink)",
  borderRadius: "var(--mantine-radius-sm)",
  cornerShape: "squircle",
  transform: "translateX(-50%)",
  zIndex: 1,
};

/**
 * The shared time axis over the charts in a `TimeSync`: ticks spaced for the current zoom, the
 * cursor's moment, and, when zoomed, a button back to the whole range. Pointing along it moves the
 * cursor in every chart. Draws nothing outside a `TimeSync`.
 */
export function TimeAxis({ height = 22 }: { height?: number | undefined }): ReactElement | null {
  const sync = useTimeSync();
  const clock = useTimeClock();
  const [box, width] = useElementWidth<HTMLDivElement>();
  if (!sync) {
    return null;
  }
  const span = sync.view.to - sync.view.from || 1;
  const x = (at: number) => ((at - sync.view.from) / span) * width;
  const spec = { type: "time", clock: sync.clock, origin: sync.full.from } as const;
  const ticks = width > 0 ? axisTicks(spec, [sync.view.from, sync.view.to], width, 90, clock) : [];
  const zoomed = span < (sync.full.to - sync.full.from) * 0.999;
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    sync.cursor.set(
      sync.view.from + ((event.clientX - rect.left) / Math.max(1, rect.width)) * span,
    );
  };
  return (
    <div
      ref={box}
      onPointerMove={onPointerMove}
      onPointerLeave={() => sync.cursor.set(null)}
      style={{ position: "relative", height }}
    >
      {ticks.map((tick) => {
        const left = x(tick.at);
        return (
          <span
            key={tick.at}
            aria-hidden
            style={{
              ...LABEL,
              left,
              transform:
                left < 20 ? "none" : left > width - 30 ? "translateX(-100%)" : "translateX(-50%)",
            }}
          >
            {tick.label}
          </span>
        );
      })}
      <TimeAxisCursor sync={sync} width={width} />
      {zoomed ? (
        <Tooltip label="Show the whole range">
          <ActionIcon
            size="sm"
            variant="default"
            aria-label="Show the whole range"
            onClick={() => sync.setView(sync.full)}
            style={{ position: "absolute", right: 0, top: 0, zIndex: 2 }}
          >
            <ArrowCounterClockwiseIcon size={12} />
          </ActionIcon>
        </Tooltip>
      ) : null}
    </div>
  );
}

/** The cursor's moment over the axis, the only part that renders again as the pointer moves. */
function TimeAxisCursor({ sync, width }: { sync: TimeSyncValue; width: number }) {
  const clock = useTimeClock();
  const cursor = useTimeCursor();
  if (cursor === null || cursor < sync.view.from || cursor > sync.view.to) {
    return null;
  }
  const at = ((cursor - sync.view.from) / (sync.view.to - sync.view.from || 1)) * width;
  return (
    <span aria-hidden style={{ ...CURSOR, left: Math.min(Math.max(40, at), width - 40) }}>
      {sync.clock === "elapsed" ? formatElapsed(cursor - sync.full.from) : hourLabel(cursor, clock)}
    </span>
  );
}
