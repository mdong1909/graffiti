import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { Loader } from "@mantine/core";
import { fbs } from "fbtee";

import { ListRow } from "./ListRow.tsx";

/**
 * The last row of a list cut short, which shows more of it in place: "Show 5 more", or "Show more"
 * when how many are left isn't known. It's inside the list, so it lines up with the rows above it
 * and the card keeps its shape as it grows. Give it the promise of what it loads
 * (`onShow={loadNext}`) and it says it's loading until that's in, or that it didn't load. A list
 * whose rest is on another page ends in a `ListRow` with an `href` and only a summary instead.
 */
export function ShowMoreRow({
  count,
  onShow,
  loading = false,
  failed = false,
}: {
  /** How many more there are, or how many this shows. */
  count?: number | undefined;
  onShow: () => void | Promise<void>;
  /** More is on its way, for a list that loads some without being asked. */
  loading?: boolean | undefined;
  /** What it loaded without being asked didn't come. */
  failed?: boolean | undefined;
}) {
  const failure = fbs(
    "Couldn’t load more. Try again.",
    "Last row of a list cut short, after pressing it to show more didn't work; pressing it again retries",
  );
  const { run, pending, error } = usePendingAction(async () => await onShow(), {
    failure,
  });
  const waiting = pending || loading;
  const problem = error ?? (failed ? failure.toString() : null);
  return (
    <ListRow
      onClick={run}
      summary={
        waiting
          ? fbs("Loading more…", "Last row of a list cut short, while more of the list loads")
          : (problem ??
            (count === undefined
              ? fbs("Show more", "Last row of a list cut short, which shows more of it in place")
              : fbs(
                  ["Show ", fbs.param("count", count), " more"],
                  "Last row of a list cut short, which shows the rest in place; the count is how many more",
                )))
      }
      end={waiting ? <Loader size={16} /> : undefined}
    />
  );
}
