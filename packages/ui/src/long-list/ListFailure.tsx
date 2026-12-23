import { Button } from "@mantine/core";
import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import { Notice } from "../Notice.tsx";

/**
 * What stands in for rows of a long list that failed: one row that couldn't draw, or the next page
 * that didn't load. One line where they'd be, so the rest of the list stays as it was.
 */
export function ListFailure({ what, onRetry }: { what: "row" | "page"; onRetry: () => void }) {
  return (
    <Notice
      tone="warning"
      action={
        <Button
          size="compact-xs"
          variant="default"
          leftSection={<ArrowClockwiseIcon size={12} weight="bold" />}
          onClick={onRetry}
        >
          {fbs("Try again", "Button beside rows of a list that failed to load")}
        </Button>
      }
    >
      {what === "row"
        ? fbs("This row couldn’t load.", "In place of one row of a list that failed to draw")
        : fbs("Couldn’t load more.", "At the end of a list whose next rows failed to load")}
    </Notice>
  );
}
