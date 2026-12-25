import { Checkbox, Text, UnstyledButton } from "@mantine/core";
import { FileIcon, TagIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./FileTile.module.css";

/** `short` is a card with a strip of the page. `bare` is the page itself, with no card. */
type TileSize = "short" | "bare";

export interface FileTileSelection {
  isSelected: boolean;
  /** Something is picked, so every tile shows its box. */
  isSelecting: boolean;
  onChange: (isSelected: boolean) => void;
}

interface FileTileProps {
  name: string;
  /** Its first page, as wide as what it's in. An icon stands in for a file without one. */
  picture?: ReactNode;
  /** Under its name: a badge, or a line of small text. */
  about: ReactNode;
  /** What it's filed under, on a line of its own that is cut short. */
  category?: string | undefined;
  size?: TileSize | undefined;
  /** Gives it a box to pick it with. Left out where files are only opened. */
  selection?: FileTileSelection | undefined;
  onOpen: () => void;
  /** A small button that opens what else can be done with it. */
  menu?: ReactNode;
}

/** A file as its name, its first page, and one thing about it. All of it opens the file. */
export function FileTile({
  name,
  picture,
  about,
  category,
  size = "short",
  selection,
  onOpen,
  menu,
}: FileTileProps) {
  return (
    <article
      aria-label={name}
      data-opens-file
      className={classes.tile}
      data-size={size}
      data-selected={selection?.isSelected || undefined}
    >
      <div className={classes.head}>
        {selection && (
          <span className={classes.mark} data-selecting={selection.isSelecting || undefined}>
            <Checkbox
              size="xs"
              aria-label={`Pick ${name}`}
              checked={selection.isSelected}
              onChange={(event) => selection.onChange(event.currentTarget.checked)}
            />
          </span>
        )}
        <UnstyledButton className={classes.open} title={name} onClick={onOpen}>
          {name}
        </UnstyledButton>
        {menu && <span className={classes.menu}>{menu}</span>}
      </div>

      <div className={classes.preview} aria-hidden="true">
        <FirstPage picture={picture} />
      </div>

      {category !== undefined && (
        <div className={classes.category}>
          <TagIcon size={14} className={classes.categoryIcon} />
          <Text span size="xs" truncate title={category}>
            {category}
          </Text>
        </div>
      )}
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
