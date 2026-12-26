import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { Badge } from "@graffiti/ui/Badge";
import { Group, Text } from "@mantine/core";
import { CheckIcon, LockSimpleIcon } from "@phosphor-icons/react";

import { getShownStatus, isSignedByAll } from "./file-status";
import { useOpeningDay } from "./locked-bid";
import type { FileRow } from "./views";

/** What stands out about a file: how its request for signatures stands, or when it was added. */
export const FileTileAbout = ({ file }: { file: FileRow }) => {
  const opensOn = useOpeningDay(file.lockedUntil);
  const badge = getBadge(file);

  if (opensOn) {
    return (
      <>
        <Group flex="none">
          <Badge size="xs" icon={<LockSimpleIcon size={12} weight="bold" />}>
            Locked
          </Badge>
        </Group>
        <Line>{`Opens ${opensOn}`}</Line>
      </>
    );
  }

  if (badge?.label === "Signed") {
    return (
      <Badge tone={badge.tone} size="xs" icon={<CheckIcon size={12} weight="bold" />}>
        {badge.label}
      </Badge>
    );
  }

  if (badge) {
    return (
      <Badge tone={badge.tone} size="xs">
        {badge.label}
      </Badge>
    );
  }

  return <Line>{`Added ${formatDay(file.addedOn)}`}</Line>;
};

const Line = ({ children }: { children: string }) => (
  <Text size="xs" c="dimmed" truncate>
    {children}
  </Text>
);

const getBadge = (file: FileRow) => {
  if (file.isYourTurn) {
    return { label: "To sign", tone: "warning" } as const;
  }

  if (file.signedOn !== null || isSignedByAll(file)) {
    return { label: "Signed", tone: "positive" } as const;
  }

  if (file.envelopeStatus === "PENDING") {
    return { label: `${file.signedCount} of ${file.signerCount} signed`, tone: "info" } as const;
  }

  return getShownStatus(file);
};
