import { Badge } from "@graffiti/ui/Badge";
import { Group, Text } from "@mantine/core";
import { CheckIcon, LockSimpleIcon } from "@phosphor-icons/react";

import { getFileStatus } from "./estate-files";
import type { EstateFile } from "./estate-files";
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

  if (file.opensOn !== undefined) {
    return (
      <>
        <Group flex="none">
          <Badge size="xs" icon={<LockSimpleIcon size={12} weight="bold" />}>
            Locked
          </Badge>
        </Group>
        <Line>{`Opens ${formatDay(file.opensOn)}`}</Line>
      </>
    );
  }

  if (status && !isOngoing) {
    return (
      <Badge tone={status.tone} size="xs">
        {status.label}
      </Badge>
    );
  }

  if (isOngoing && file.signedOn !== "") {
    return (
      <>
        <Group flex="none">
          <Badge tone="positive" size="xs" icon={<CheckIcon size={12} weight="bold" />}>
            Signed
          </Badge>
        </Group>
        {file.endsOn !== "" && <Line>{getEnd(file)}</Line>}
      </>
    );
  }

  return <Line>{isOngoing ? getEnd(file) : `Added ${formatDay(file.addedOn)}`}</Line>;
};

const Line = ({ children }: { children: string }) => (
  <Text size="xs" c="dimmed" truncate>
    {children}
  </Text>
);

const getEnd = ({ endsOn }: EstateFile) =>
  endsOn === "" ? "No end date" : `Ends ${formatDay(endsOn)}`;
