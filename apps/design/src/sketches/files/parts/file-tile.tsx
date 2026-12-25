import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Badge } from "@graffiti/ui/Badge";
import { Text } from "@mantine/core";

import { getDaysLeft, getFileStatus } from "./estate-files";
import type { ActionKind, EstateFile } from "./estate-files";
import { CONTRACT_STATUSES, formatDay, getPdfPath } from "./filed-contracts";
import { PdfPage } from "./pdf-page";

/** Null where nothing can draw it, as for a PDF with a password. */
export const getPicture = (file: EstateFile, pixelsPerPoint = 0.5) => {
  if (file.photo !== undefined) {
    return <img src={file.photo} alt="" data-photo />;
  }

  return file.isLocked ? null : (
    <PdfPage
      path={getPdfPath({ id: file.sample })}
      pageNumber={1}
      pixelsPerPoint={pixelsPerPoint}
    />
  );
};

/** What stands out about a file. Most contracts are ongoing, so that goes unsaid and it says until when. */
export const FileState = ({ file }: { file: EstateFile }) => {
  const status = getFileStatus(file);
  const isOngoing = status === CONTRACT_STATUSES.ongoing;

  if (status && !isOngoing) {
    return (
      <Badge tone={status.tone} size="xs">
        {status.label}
      </Badge>
    );
  }

  return <Line>{isOngoing ? getEnd(file) : `Added ${formatDay(file.addedOn)}`}</Line>;
};

/** Under a pile, which already says what the file needs. */
export const NeedState = ({ file, kind }: { file: EstateFile; kind: ActionKind }) => (
  <Line>
    {kind === "ending"
      ? formatDaysLeft(getDaysLeft(file))
      : `Added ${formatDate(new Date(file.addedOn), { month: "short", day: "numeric", timeZone: "UTC" })}`}
  </Line>
);

const Line = ({ children }: { children: string }) => (
  <Text size="xs" c="dimmed" truncate>
    {children}
  </Text>
);

const getEnd = ({ endsOn }: EstateFile) =>
  endsOn === "" ? "No end date" : `Ends ${formatDay(endsOn)}`;

const formatDaysLeft = (days: number) => {
  if (days === 0) {
    return "Ends today";
  }

  return days === 1 ? "1 day left" : `${days} days left`;
};
