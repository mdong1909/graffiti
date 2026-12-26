import { RecentActivity } from "@graffiti/ui/ActivityLog";
import { DotOutlineIcon } from "@phosphor-icons/react";

import { findEventLook } from "../feed/event-looks";
import type { FileRow } from "./views";

/** What has happened to a file, the latest last. */
export const FileActivity = ({ activity }: Pick<FileRow, "activity">) => (
  <RecentActivity
    activity={activity.map(({ id, kind, text, at }) => {
      const { icon, color } = findEventLook(kind) ?? { icon: DotOutlineIcon, color: "gray" };

      return { id, icon, color, text, at };
    })}
  />
);
