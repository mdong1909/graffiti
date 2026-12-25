import { Checkbox, UnstyledButton } from "@mantine/core";
import { FileIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./FileTile.module.css";

/** `short` is a card with a strip of the page. `bare` is the page itself, with no card. */
type TileSize = "short" | "bare";

interface FileTileProps {
  name: string;
  /** Its first page, as wide as what it's in. An icon stands in for a file without one. */
  picture?: ReactNode;
  /** Under its name: a badge, or a line of small text. */
  about: ReactNode;
  size?: TileSize | undefined;
  isSelected: boolean;
  /** Something is picked, so every tile shows its box. */
  isSelecting: boolean;
  onSelectedChange: (isSelected: boolean) => void;
  onOpen: () => void;
  /** A small button that opens what else can be done with it. */
  menu?: ReactNode;
}

/** A file as its name, its first page, and one thing about it. All of it opens the file. */
export function FileTile({
  name,
  picture,
  about,
  size = "short",
  isSelected,
  isSelecting,
  onSelectedChange,
  onOpen,
  menu,
}: FileTileProps) {
  return (
    <article
      aria-label={name}
      data-opens-file
      className={classes.tile}
      data-size={size}
      data-selected={isSelected || undefined}
    >
      <div className={classes.head}>
        <span className={classes.mark} data-selecting={isSelecting || undefined}>
          <Checkbox
            size="xs"
            aria-label={`Pick ${name}`}
            checked={isSelected}
            onChange={(event) => onSelectedChange(event.currentTarget.checked)}
          />
        </span>
        <UnstyledButton className={classes.open} title={name} onClick={onOpen}>
          {name}
        </UnstyledButton>
        {menu && <span className={classes.menu}>{menu}</span>}
      </div>

      <div className={classes.preview} aria-hidden="true">
        <FirstPage picture={picture} />
      </div>

      <div className={classes.about}>{about}</div>
    </article>
  );
}

/** As many tiles in a row as fit. */
export function FileTiles({
  size = "short",
  children,
}: {
  size?: TileSize | undefined;
  children: ReactNode;
}) {
  return (
    <div className={classes.tiles} data-size={size}>
      {children}
    </div>
  );
}

export function FirstPage({ picture }: { picture?: ReactNode }) {
  return picture ? (
    <div className={classes.page}>{picture}</div>
  ) : (
    <FileIcon size={24} className={classes.noPicture} />
  );
}
