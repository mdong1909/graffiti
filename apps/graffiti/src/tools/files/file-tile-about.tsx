import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { Badge } from "@graffiti/ui/Badge";
import { Group, Text } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";

import { getShownStatus, isSignedByAll } from "./file-status";
import type { FileRow } from "./views";

/** What stands out about a file. Most contracts are ongoing, so that goes unsaid and it says until when. */
export const FileTileAbout = ({ file }: { file: FileRow }) => {
  const badge = getBadge(file);

  if (badge?.label === "Signed") {
    return (
      <>
        <Group flex="none">
          <Badge tone={badge.tone} size="xs" icon={<CheckIcon size={12} weight="bold" />}>
            {badge.label}
          </Badge>
        </Group>
        {file.endsOn !== null && <Line>{getDate(file)}</Line>}
      </>
    );
  }

  if (badge) {
    return (
      <Badge tone={badge.tone} size="xs">
        {badge.label}
      </Badge>
    );
  }

  return <Line>{getDate(file)}</Line>;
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

  const status = getShownStatus(file);

  if (isSignedByAll(file) && status?.label !== "Ended") {
    return { label: "Signed", tone: "positive" } as const;
  }

  if (file.envelopeStatus === "PENDING") {
    return { label: `${file.signedCount} of ${file.signerCount} signed`, tone: "info" } as const;
  }

  return status?.label === "Ongoing" ? null : status;
};

const getDate = ({ status, endsOn, addedOn }: FileRow) => {
  if (status === null) {
    return `Added ${formatDay(addedOn)}`;
  }

  return endsOn === null ? "No end date" : `Ends ${formatDay(endsOn)}`;
};
