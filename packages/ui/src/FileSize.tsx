import { numberFormats } from "@graffiti/shared/format/format.js";

import { PlaceholderText } from "./loading/Placeholder.tsx";
import { useTimeClock } from "./TimeProvider.tsx";

import classes from "./FileSize.module.css";

/**
 * How big a file is, written the reader's way: "940 bytes", "47 kB", "14.2 MB", with the number ahead
 * of its dimmed unit. In a `column` the units end where it does, and the numbers line up. It has no
 * icon: a column's heading, or the file it's beside, says what it is. Inside a `Placeholder`, `bytes` of
 * `undefined` is a short bar.
 */
export function FileSize({
  bytes,
  column = false,
}: {
  bytes: number | undefined;
  /** In a column of sizes, which ends at the right. */
  column?: boolean | undefined;
}) {
  const numbers = numberFormats(useTimeClock().region);
  if (bytes === undefined) {
    return <PlaceholderText width={52} />;
  }
  const size = numbers.fileSize(bytes);
  // The number may have spaces of its own, between its thousands.
  const unit = size.lastIndexOf(" ");
  return (
    <span className={classes.size}>
      {size.slice(0, unit)}{" "}
      <span className={classes.unit} data-column={column || undefined}>
        {size.slice(unit + 1)}
      </span>
    </span>
  );
}
