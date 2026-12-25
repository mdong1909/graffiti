import { ROW_STATUS_LOOKS } from "@graffiti/shared/rowStatuses.ts";
import type { RowStatusKind } from "@graffiti/shared/rowStatuses.ts";
import {
  ArrowBendUpLeftIcon,
  AtIcon,
  CloudSlashIcon,
  HandArrowDownIcon,
  HourglassIcon,
  MinusCircleIcon,
  PlusCircleIcon,
  StopCircleIcon,
  UserCircleCheckIcon,
  WarningOctagonIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { Badge } from "./Badge.tsx";
import { LimitIcon, ReviewIcon } from "./conceptIcons.tsx";

/**
 * Each kind's icon. A status glyph for something broken or that can't be undone is filled in its
 * tone's color, as the icons skill's weights say; the rest are bold, at the badge's size.
 */
export const ROW_STATUS_ICONS: Readonly<Record<RowStatusKind, { icon: Icon; filled?: true }>> = {
  assigned: { icon: UserCircleCheckIcon },
  review: { icon: ReviewIcon },
  handed: { icon: HandArrowDownIcon },
  waiting: { icon: HourglassIcon },
  mentioned: { icon: AtIcon },
  replied: { icon: ArrowBendUpLeftIcon },
  limit: { icon: LimitIcon },
  atLimit: { icon: LimitIcon, filled: true },
  offline: { icon: CloudSlashIcon },
  stopped: { icon: StopCircleIcon },
  failed: { icon: XCircleIcon, filled: true },
  destructive: { icon: WarningOctagonIcon, filled: true },
  added: { icon: PlusCircleIcon },
  removed: { icon: MinusCircleIcon },
};

/**
 * Why a row is in its list, as a badge with the kind's icon, words, and tone (`rowStatuses.ts`
 * lists the kinds). Never free text: a row passes the kind to `ListRow`'s or `RequestCard`'s
 * `status`, which draws this, and anything else it wants to say goes in its summary. `xs` sits in
 * a row; `sm` beside a heading, as a thing's pane repeats its row's status over its title.
 */
export function RowStatus({
  kind,
  size = "xs",
}: {
  kind: RowStatusKind;
  size?: "xs" | "sm" | undefined;
}) {
  const { label, tone } = ROW_STATUS_LOOKS[kind];
  const { icon: KindIcon, filled } = ROW_STATUS_ICONS[kind];
  return (
    <Badge size={size} tone={tone} icon={<KindIcon weight={filled ? "fill" : "bold"} />}>
      {label}
    </Badge>
  );
}
