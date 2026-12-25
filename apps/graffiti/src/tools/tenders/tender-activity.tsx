import { ActivityLog, ActivityLogLine } from "@graffiti/ui/ActivityLog";
import type { MarkColor } from "@graffiti/ui/Mark";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { Section } from "@graffiti/ui/Section";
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
  <Section title="Recent activity">
    <ActivityLog>
      {activity.map(({ id, kind, text, at }) => {
        const { icon, color } = ACTIVITY_MARKS[kind] ?? { icon: DotOutlineIcon, color: "gray" };

        return (
          <ActivityLogLine key={id} icon={icon} color={color} time={<RelativeTime at={at} />}>
            {text}
          </ActivityLogLine>
        );
      })}
    </ActivityLog>
  </Section>
);

const ACTIVITY_MARKS: Partial<Record<string, { icon: Icon; color: MarkColor }>> = {
  "tenders.opened": { icon: GavelIcon, color: "teal" },
  "tenders.invited": { icon: UserPlusIcon, color: "blue" },
  "tenders.resent": { icon: PaperPlaneTiltIcon, color: "blue" },
  "tenders.bid": { icon: LockSimpleIcon, color: "positive" },
  "tenders.declined": { icon: ProhibitIcon, color: "red" },
};
