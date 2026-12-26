import { RecentActivity } from "@graffiti/ui/ActivityLog";
import type { MarkColor } from "@graffiti/ui/Mark";
import {
  DotOutlineIcon,
  GavelIcon,
  LockSimpleIcon,
  PaperPlaneTiltIcon,
  ProhibitIcon,
  UserPlusIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import type { TenderRow } from "./views";

/** What has happened to a tender, the latest last. */
export const TenderActivity = ({ activity }: Pick<TenderRow, "activity">) => (
  <RecentActivity
    activity={activity.map(({ id, kind, text, at }) => ({
      id,
      text,
      at,
      ...(ACTIVITY_MARKS[kind] ?? { icon: DotOutlineIcon, color: "gray" }),
    }))}
  />
);

const ACTIVITY_MARKS: Partial<Record<string, { icon: Icon; color: MarkColor }>> = {
  "tenders.opened": { icon: GavelIcon, color: "teal" },
  "tenders.invited": { icon: UserPlusIcon, color: "blue" },
  "tenders.resent": { icon: PaperPlaneTiltIcon, color: "blue" },
  "tenders.bid": { icon: LockSimpleIcon, color: "positive" },
  "tenders.declined": { icon: ProhibitIcon, color: "red" },
};
