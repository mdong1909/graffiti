import { RecentActivity } from "@graffiti/ui/ActivityLog";
import type { MarkColor } from "@graffiti/ui/Mark";
import { ArrowsInSimpleIcon, FolderIcon, TagIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import type { EstateFile, FileEvent } from "./estate-files";

/** What has happened to a file, the latest last. */
export const FileActivity = ({ activity }: Pick<EstateFile, "activity">) => (
  <RecentActivity
    activity={activity.map(({ kind, text, on }) => ({
      id: kind,
      text,
      at: Date.parse(on),
      ...EVENT_MARKS[kind],
    }))}
  />
);

const EVENT_MARKS: Record<FileEvent["kind"], { icon: Icon; color: MarkColor }> = {
  uploaded: { icon: FolderIcon, color: "orange" },
  compressed: { icon: ArrowsInSimpleIcon, color: "gray" },
  categorized: { icon: TagIcon, color: "blue" },
};
