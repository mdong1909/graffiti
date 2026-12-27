import { Badge } from "@graffiti/ui/Badge";
import { FileTileImage } from "@graffiti/ui/files/FileTile";
import { Group, Text } from "@mantine/core";
import { CheckIcon, LockSimpleIcon } from "@phosphor-icons/react";

import { getFileStatus } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { formatDay, getPdfPath } from "./filed-contracts";
import { PdfPage } from "./pdf-page";

/** Null where nothing can draw it, as for a PDF with a password. */
export const getPicture = (file: EstateFile, pixelsPerPoint = 0.5) => {
  if (file.photo !== undefined) {
    return <FileTileImage src={file.photo} isPhoto />;
  }

  return file.isLocked ? null : (
    <PdfPage
      path={getPdfPath({ id: file.sample })}
      pageNumber={1}
      pixelsPerPoint={pixelsPerPoint}
    />
  );
};

/** What stands out about a file: how its request for signatures stands, or when it was added. */
export const FileState = ({ file }: { file: EstateFile }) => {
  const status = getFileStatus(file);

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

  if (status) {
    return (
      <Badge
        tone={status.tone}
        size="xs"
        icon={status.label === "Signed" && <CheckIcon size={12} weight="bold" />}
      >
        {status.label}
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
