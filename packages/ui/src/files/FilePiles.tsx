import { Text, UnstyledButton } from "@mantine/core";
import type { ReactNode } from "react";

import { FirstPage } from "./FileTile.tsx";

import classes from "./FilePiles.module.css";

interface FilePileProps {
  /** What its files have in common: "To sign". */
  title: string;
  /** How many there are, or the only one's name. */
  about: string;
  /** Each file's first page, the top one first. Three show. An icon stands in for one that's null. */
  pictures: ReadonlyArray<ReactNode>;
  /** Whether its files are laid out below. Leave it out for a pile of one, which opens its file. */
  isOpen?: boolean | undefined;
  onClick: () => void;
}

/** Piles side by side, as many as fit. */
export function FilePiles({ children }: { children: ReactNode }) {
  return <div className={classes.piles}>{children}</div>;
}

/** Files that need the same thing, as their pages on top of each other. */
export function FilePile({ title, about, pictures, isOpen, onClick }: FilePileProps) {
  return (
    <UnstyledButton
      className={classes.pile}
      data-opens-file={isOpen === undefined || undefined}
      aria-expanded={isOpen}
      onClick={onClick}
    >
      <span className={classes.sheets} aria-hidden="true">
        {pictures.slice(0, 3).map((picture, index) => (
          // oxlint-disable-next-line react/no-array-index-key -- a pile has no order to keep, and a picture no id
          <span key={index} className={classes.sheet}>
            <FirstPage picture={picture} />
          </span>
        ))}
      </span>
      <span className={classes.label}>
        <Text component="span" size="sm" fw={500} truncate>
          {title}
        </Text>
        <Text component="span" size="xs" c="dimmed" lineClamp={2}>
          {about}
        </Text>
      </span>
    </UnstyledButton>
  );
}
