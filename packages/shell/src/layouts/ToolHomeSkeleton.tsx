import { PendingDetail } from "@graffiti/ui/loading/Pending";
import { SkeletonLine, SkeletonRows } from "@graffiti/ui/loading/Skeletons";
import { Stack } from "@mantine/core";

/**
 * A tool's index page while its sections load after a client navigation: headed rows in the
 * shape `ToolHomePage`'s sections take, a list by default or a people grid with
 * `shape="grid"` for pages of people and teams.
 *
 * @deprecated Draw the page's own sections with no data instead: `FatePage`'s `preview` is a
 * `Placeholder`, so the page's toolbar and `Section`s with their real headings, a
 * `RowList placeholder={n}` for each list, and `undefined` for the rest draw at their loaded
 * size. Kept until every app has switched.
 */
export function ToolHomeSkeleton({
  sections = 2,
  rows = 3,
  shape = "list",
}: {
  sections?: number | undefined;
  rows?: number | undefined;
  shape?: "list" | "grid" | undefined;
}) {
  return (
    <Stack gap="lg">
      {/* At the top of the content, where a long wait's line is in sight. */}
      <PendingDetail />
      {Array.from({ length: sections }, (_, section) => (
        <Stack key={section} gap={8}>
          <SkeletonLine width={110} height={12} />
          {shape === "grid" ? (
            <SkeletonRows count={rows} />
          ) : (
            <SkeletonRows count={rows} columns={1} avatar={28} spacing={8} lines={["60%"]} />
          )}
        </Stack>
      ))}
    </Stack>
  );
}
