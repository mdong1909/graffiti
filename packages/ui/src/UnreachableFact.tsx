/// <reference types="fbtee/ReactTypes.d.ts" />

import type { PartRetry } from "@graffiti/client/errors/usePartRetry.ts";
import { ActionIcon, Tooltip } from "@mantine/core";
import { ArrowClockwiseIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import { PageFact } from "./PageFact.tsx";

import classes from "./UnreachableFact.module.css";

/**
 * A fact's value when it couldn't be read, under its label in a page's side column: "Didn’t load"
 * and Retry. `retry` (`usePartRetry`) asks again, by itself too, as for `UnreachableServiceRow`. The
 * label says what's missing, so an empty one never reads as there being none. Where one line stands for
 * several facts and there's no label over it, `missing` says what: "Details from Graffiti didn’t load".
 *
 * ```tsx
 * { label: "On call", value: <UnreachableFact retry={usePartRetry(refetch)} /> }
 * ```
 */
export function UnreachableFact({
  missing,
  retry: { retry, retrying },
}: {
  /** What didn't load, a plural, where no label says: "Details from Graffiti". */
  missing?: string | undefined;
  retry: PartRetry;
}) {
  const label = fbs("Retry", "Button beside a fact that didn't load, asking for it again");
  return (
    <PageFact
      mark={
        <WarningCircleIcon
          size={16}
          weight="fill"
          style={{ color: "var(--mantine-color-orange-6)" }}
        />
      }
    >
      {missing === undefined ? (
        <fbt desc="The value of a fact in a page's side column that couldn't be read, under a label naming it, like On call">
          Didn’t load
        </fbt>
      ) : (
        fbs(
          [fbs.param("things", missing), " didn’t load"],
          "A line where several facts go, on a page or a hover card, naming what couldn't be read",
        )
      )}
      <Tooltip label={label}>
        <ActionIcon
          className={classes.retry}
          size={20}
          loading={retrying}
          aria-label={label}
          onClick={() => void retry()}
        >
          <ArrowClockwiseIcon size={14} />
        </ActionIcon>
      </Tooltip>
    </PageFact>
  );
}
