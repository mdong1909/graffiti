import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { Badge } from "@graffiti/ui/Badge";
import { Text } from "@mantine/core";

import { formatDaysLeft } from "./file-needs";
import type { FileNeed } from "./file-needs";
import { getShownStatus } from "./file-status";
import type { FileRow } from "./views";

/** What stands out about a file. Most contracts are ongoing, so that goes unsaid and it says until when. */
export const FileTileAbout = ({ file }: { file: FileRow }) => {
  const badge = getBadge(file);

  if (badge) {
    return (
      <Badge tone={badge.tone} size="xs">
        {badge.label}
      </Badge>
    );
  }

  return <Line>{getDate(file)}</Line>;
};

/** When a file began to need something, or how long it has, under a pile that already says what. */
export const FileNeedAbout = ({ file, need }: { file: FileRow; need: FileNeed }) => (
  <Line>
    {need === "ending" && file.daysLeft !== null
      ? formatDaysLeft(file.daysLeft)
      : `Added ${formatDay(file.addedOn)}`}
  </Line>
);

const Line = ({ children }: { children: string }) => (
  <Text size="xs" c="dimmed" truncate>
    {children}
  </Text>
);

const getBadge = (file: FileRow) => {
  if (file.isYourTurn) {
    return { label: "To sign", tone: "warning" } as const;
  }

  if (file.envelopeStatus === "PENDING") {
    return { label: `${file.signedCount} of ${file.signerCount} signed`, tone: "info" } as const;
  }

  const status = getShownStatus(file);

  return status?.label === "Ongoing" ? null : status;
};

const getDate = ({ status, endsOn, addedOn }: FileRow) => {
  if (status === null) {
    return `Added ${formatDay(addedOn)}`;
  }

  return endsOn === null ? "No end date" : `Ends ${formatDay(endsOn)}`;
};
