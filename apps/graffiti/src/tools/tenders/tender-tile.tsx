import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { Badge } from "@graffiti/ui/Badge";
import { FileTile } from "@graffiti/ui/files/FileTile";
import { OverlapStack } from "@graffiti/ui/OverlapStack";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Text } from "@mantine/core";
import { UsersIcon } from "@phosphor-icons/react";

import { getTenderBadge } from "./tender-status";
import type { TenderRow } from "./views";

type TenderTileProps = {
  tender: TenderRow;
  onOpen: () => void;
};

/** A tender as its name, who is invited, and until when. */
export const TenderTile = ({ tender, onOpen }: TenderTileProps) => {
  const { title, closesAt, isClosed, vendors } = tender;
  const { timeZone } = useTimeClock();
  const badge = getTenderBadge(tender);
  const day = formatDate(new Date(closesAt), { dateStyle: "medium", timeZone });

  return (
    <FileTile
      name={title}
      preview={
        <OverlapStack
          aria-hidden
          size={28}
          items={vendors.map(({ id, name }) => ({
            key: id,
            name,
            mark: <AccountAvatar name={name} size={28} />,
          }))}
        />
      }
      category={`${vendors.length} ${vendors.length === 1 ? "vendor" : "vendors"} invited`}
      categoryIcon={UsersIcon}
      about={
        <>
          <Badge tone={badge.tone} size="xs">
            {badge.label}
          </Badge>
          <Text size="xs" c="dimmed" truncate>
            {isClosed ? day : `Until ${day}`}
          </Text>
        </>
      }
      onOpen={onOpen}
    />
  );
};
