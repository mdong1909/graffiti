import { usePointerRest } from "@graffiti/client/hooks/use-pointer-rest.ts";
import { UnstyledButton } from "@mantine/core";
import type { ReactNode } from "react";

import classes from "./PostPicture.module.css";

export type PostPicture = {
  id: string;
  /** What it's a picture of. */
  label: string;
  /** An `img`, with `data-photo` when it's a photo rather than a page. */
  picture: ReactNode;
  /** Left out when it can't be opened. */
  onOpen?: (() => void) | undefined;
  /** The pointer rests on it or presses it, so what it opens can start loading. */
  onAboutToOpen?: (() => void) | undefined;
};

/** How many of an album show. The last says how many more there are. */
export const ALBUM_SIZE = 4;

type PictureProps = Omit<PostPicture, "id"> & {
  isWide?: boolean;
  /** How many more there are than the album shows. */
  more?: number;
  /** What pressing it does, when that isn't opening it. */
  action?: string;
};

/** One picture of a post or a comment, which fills the place it is given. */
export function Picture({
  label,
  picture,
  onOpen,
  onAboutToOpen,
  isWide = false,
  more = 0,
  action = `Open ${label}`,
}: PictureProps) {
  const rest = usePointerRest(onAboutToOpen);
  const content = (
    <>
      {picture}
      {more > 0 && <span className={classes.more}>+{more}</span>}
    </>
  );

  return onOpen ? (
    <UnstyledButton
      className={classes.picture}
      data-wide={isWide || undefined}
      aria-label={action}
      onClick={onOpen}
      {...rest}
    >
      {content}
    </UnstyledButton>
  ) : (
    <div className={classes.picture} data-wide={isWide || undefined} role="img" aria-label={label}>
      {content}
    </div>
  );
}
