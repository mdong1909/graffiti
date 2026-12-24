import { Badge } from "@graffiti/ui/Badge";
import { Checkbox, Text, UnstyledButton } from "@mantine/core";
import { LockSimpleIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { getFileStatus } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { FileMenu } from "./file-actions";
import type { FileAction } from "./file-actions";
import { CONTRACT_STATUSES, formatDay, getPdfPath } from "./filed-contracts";
import { PdfPage } from "./pdf-page";

import classes from "./file-tile.module.css";

/** `short` is a card with a strip of the page. `bare` is the page itself, with no card. */
export type TileSize = "short" | "bare";

type FileTileProps = {
  file: EstateFile;
  size?: TileSize;
  /** Under its name, in place of its status or a date. */
  about?: ReactNode;
  isSelected: boolean;
  /** Something is picked, so every tile shows its box. */
  isSelecting: boolean;
  onSelectedChange: (isSelected: boolean) => void;
  onOpen: () => void;
  onAction: (action: FileAction) => void;
};

/** A file as its name, its first page, and its status or a date. */
export const FileTile = ({
  file,
  size = "short",
  about,
  isSelected,
  isSelecting,
  onSelectedChange,
  onOpen,
  onAction,
}: FileTileProps) => (
  <article
    data-opens-file
    className={classes.tile}
    data-size={size}
    data-selected={isSelected || undefined}
  >
    <div className={classes.head}>
      <span className={classes.mark} data-selecting={isSelecting || undefined}>
        <Checkbox
          size="xs"
          className={classes.check}
          aria-label={`Pick ${file.name}`}
          checked={isSelected}
          onChange={(event) => onSelectedChange(event.currentTarget.checked)}
        />
      </span>
      <UnstyledButton className={classes.open} title={file.name} onClick={onOpen}>
        {file.name}
      </UnstyledButton>
      <span className={classes.menu}>
        <FileMenu file={file} size="sm" onAction={onAction} />
      </span>
    </div>

    <div className={classes.preview} aria-hidden="true">
      <FirstPage file={file} pixelsPerPoint={size === "short" ? 1 : 0.5} />
    </div>

    {about ?? <FileState file={file} />}
  </article>
);

/** The top of a file's first page, or a lock where nothing can draw it. */
export const FirstPage = ({
  file,
  pixelsPerPoint = 0.5,
}: {
  file: EstateFile;
  pixelsPerPoint?: number;
}) =>
  file.isLocked ? (
    <LockSimpleIcon size={24} weight="duotone" className={classes.locked} />
  ) : (
    <div className={classes.page}>
      <PdfPage
        path={getPdfPath({ id: file.sample })}
        pageNumber={1}
        pixelsPerPoint={pixelsPerPoint}
      />
    </div>
  );

/** As many tiles in a row as fit. */
export const FileTiles = ({
  size = "short",
  children,
}: {
  size?: TileSize;
  children: ReactNode;
}) => (
  <div className={classes.tiles} data-size={size}>
    {children}
  </div>
);

/** What stands out about a file. Most contracts are ongoing, so that goes unsaid and it says until when. */
const FileState = ({ file }: { file: EstateFile }) => {
  const status = getFileStatus(file);
  const isOngoing = status === CONTRACT_STATUSES.ongoing;

  if (status && !isOngoing) {
    return (
      <div className={classes.state}>
        <Badge tone={status.tone} size="xs">
          {status.label}
        </Badge>
      </div>
    );
  }

  return (
    <div className={classes.state}>
      <Text size="xs" c="dimmed" truncate>
        {isOngoing ? getEnd(file) : `Added ${formatDay(file.addedOn)}`}
      </Text>
    </div>
  );
};

const getEnd = ({ endsOn }: EstateFile) =>
  endsOn === "" ? "No end date" : `Ends ${formatDay(endsOn)}`;
