import { Badge } from "@graffiti/ui/Badge";
import { CheckIcon, LockSimpleIcon } from "@phosphor-icons/react";

import { getShownStatus, isSignedByAll } from "./file-status";
import { useOpeningDay } from "./locked-bid";
import type { FileRow } from "./views";

/** How a file's request for signatures stands, or the day a bid opens. Null for a file with neither. */
export const FileTileStatus = ({ file }: { file: FileRow }) => {
  const opensOn = useOpeningDay(file.lockedUntil);
  const badge = getBadge(file);

  if (opensOn) {
    return (
      <Badge size="xs" icon={<LockSimpleIcon size={12} weight="bold" />}>
        {`Opens ${opensOn}`}
      </Badge>
    );
  }

  return (
    badge && (
      <Badge
        tone={badge.tone}
        size="xs"
        icon={badge.label === "Signed" && <CheckIcon size={12} weight="bold" />}
      >
        {badge.label}
      </Badge>
    )
  );
};

export const hasTileStatus = (file: FileRow) =>
  file.lockedUntil !== null || Boolean(getBadge(file));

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
