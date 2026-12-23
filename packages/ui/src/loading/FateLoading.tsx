import type { FateMatch } from "@graffiti/client/fate/activity.ts";
import { describeOperations, formatWait, waitProgress } from "@graffiti/client/loading/wait.ts";
import { Text } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";

import { useWait } from "./Pending.tsx";

import classes from "./FateLoading.module.css";

/**
 * A loading state for a whole area with nothing to draw yet, like a chat's messages: what's
 * loading, a bar that fills over the time this kind of request usually takes (or slows toward
 * the end when that isn't known yet), and how long it's been against that. Where the content's
 * shape is known, use `Pending` with a preview or `Skeleton*` shapes instead.
 *
 * Put it where a `Suspense` fallback goes. It reports the fate requests that started as it
 * appeared; pass `match` to name the type (and field) to report instead.
 */
export function FateLoading({
  label,
  match,
  hint,
}: {
  /** What's loading, "Loading messages". */
  label: string;
  /** The requests it waits on; any of them. */
  match?: FateMatch | ReadonlyArray<FateMatch> | undefined;
  /** A line under the details, for why it's slow. */
  hint?: ReactNode | undefined;
}) {
  const [since] = useState(() => (typeof performance === "undefined" ? 0 : performance.now()));
  const { operations, elapsed, usual, ticking } = useWait({ since, match });
  const progress = waitProgress(elapsed, usual);
  const what = describeOperations(operations);
  const details = ticking ? formatWait(elapsed, usual) : null;

  return (
    <div className={classes.root} role="status" aria-live="polite">
      <Text size="sm" fw={500}>
        {label}
      </Text>
      {/*
       * Rendered on the server, this streams as plain HTML that React doesn't hydrate while
       * the server is still waiting, so until the browser takes over the bar fills and the
       * seconds count with CSS alone.
       */}
      <div
        className={classes.track}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={ticking ? Math.round(progress * 100) : undefined}
      >
        <div
          className={classes.fill}
          data-waiting={!ticking || undefined}
          style={ticking ? { width: `${progress * 100}%` } : undefined}
        />
      </div>
      <Text size="xs" c="dimmed" className={classes.details}>
        {details ? (
          <>
            {details}
            {what && ` for ${what}`}
          </>
        ) : (
          <span className={classes.counter} />
        )}
      </Text>
      {hint && (
        <Text size="xs" c="dimmed" ta="center" maw={360}>
          {hint}
        </Text>
      )}
    </div>
  );
}
