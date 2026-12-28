import { Badge } from "@graffiti/ui/Badge";
import { FileTileImage } from "@graffiti/ui/files/FileTile";
import { TileTags } from "@graffiti/ui/files/TileTags";
import { CheckIcon, LockSimpleIcon } from "@phosphor-icons/react";

import { ESTATE_CATEGORIES } from "./estate-categories";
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

/** How a file's request for signatures stands, or the day a bid opens. */
export const FileState = ({ file }: { file: EstateFile }) => {
  const status = getFileStatus(file);

  if (file.opensOn !== undefined) {
    return (
      <Badge size="xs" icon={<LockSimpleIcon size={12} weight="bold" />}>
        {`Opens ${formatDay(file.opensOn).replace(/, \d+$/, "")}`}
      </Badge>
    );
  }

  return (
    status && (
      <Badge
        tone={status.tone}
        size="xs"
        icon={status.label === "Signed" && <CheckIcon size={12} weight="bold" />}
      >
        {status.label}
      </Badge>
    )
  );
};

export const FileTags = ({ file }: { file: EstateFile }) => (
  <TileTags
    tags={file.categories.map(withColor)}
    suggested={file.unsureCategories.map(withColor)}
  />
);

const withColor = (name: string) => ({
  name,
  color: ESTATE_CATEGORIES.find((tag) => tag.name === name)?.color,
});
