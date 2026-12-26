import { useNearScreen } from "@graffiti/client/hooks/use-near-screen.ts";
import { Text, UnstyledButton } from "@mantine/core";
import { FileIcon, TagIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { Children, createContext, use, useEffect, useRef } from "react";
import type { ReactNode } from "react";

import classes from "./FileTile.module.css";

interface FileTileProps {
  name: string;
  /** Its first page, as wide as what it's in. A photo, an `img` with `data-photo`, fills it instead. An icon stands in for a file without one. */
  picture?: ReactNode;
  /** In place of its first page, in the middle: what stands for something that isn't a file, like a tender's vendors. */
  preview?: ReactNode;
  /** Under its name: a badge, or a line of small text. */
  about: ReactNode;
  /** What it's filed under, on a line of its own that is cut short. */
  category?: string | undefined;
  /** Leads that line, when it says something else. */
  categoryIcon?: Icon | undefined;
  onOpen: () => void;
  /** The pointer rests on it or presses it, so what it opens can start loading. */
  onAboutToOpen?: (() => void) | undefined;
  /** A small button that opens what else can be done with it. */
  menu?: ReactNode;
}

/**
 * A file as a card: its name, a strip of its first page, and one thing about it. All of it opens the file. Far down a `FileTiles` it is
 * only its name, at its full size, until it comes near the screen.
 */
export function FileTile({
  name,
  picture,
  preview,
  about,
  category,
  categoryIcon: CategoryIcon = TagIcon,
  onOpen,
  onAboutToOpen,
  menu,
}: FileTileProps) {
  const rest = usePointerRest(onAboutToOpen);
  const { ref, isNear } = useNearScreen<HTMLElement>(use(IsDrawnAtOnce));

  return (
    <article ref={ref} aria-label={name} data-opens-file className={classes.tile}>
      <div className={classes.head}>
        <UnstyledButton className={classes.open} title={name} onClick={onOpen} {...rest}>
          {name}
        </UnstyledButton>
        {isNear && menu && <span className={classes.menu}>{menu}</span>}
      </div>

      <div className={classes.preview} aria-hidden="true">
        {isNear &&
          (preview ? (
            <div className={classes.centered}>{preview}</div>
          ) : (
            <FirstPage picture={picture} />
          ))}
      </div>

      {category !== undefined && (
        <div className={classes.category}>
          {isNear && (
            <>
              <CategoryIcon size={14} className={classes.categoryIcon} />
              <Text span size="xs" truncate title={category}>
                {category}
              </Text>
            </>
          )}
        </div>
      )}
      <div className={classes.about}>{isNear && about}</div>
    </article>
  );
}

/** More than most screens show, so the first look at a page has no empty tiles. */
const DRAWN_AT_ONCE = 60;

const IsDrawnAtOnce = createContext(true);

/** As many tiles in a row as fit. A long list is drawn as it's scrolled to. */
export function FileTiles({ children }: { children: ReactNode }) {
  return (
    <div className={classes.tiles}>
      {Children.map(children, (tile, index) => (
        <IsDrawnAtOnce value={index < DRAWN_AT_ONCE}>{tile}</IsDrawnAtOnce>
      ))}
    </div>
  );
}

function FirstPage({ picture }: { picture?: ReactNode }) {
  return picture ? (
    <div className={classes.page}>{picture}</div>
  ) : (
    <FileIcon size={24} className={classes.noPicture} />
  );
}

/** Long enough that a pointer passing over many tiles on its way loads none of them. */
const REST_MS = 100;

const usePointerRest = (onRest: (() => void) | undefined) => {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = () => clearTimeout(timer.current);

  useEffect(() => () => clearTimeout(timer.current), []);

  return {
    onPointerEnter: ({ pointerType }: { pointerType: string }) => {
      // A finger only enters as it presses, and may be scrolling.
      if (onRest && pointerType === "mouse") {
        stop();
        timer.current = setTimeout(onRest, REST_MS);
      }
    },
    onPointerLeave: stop,
    onPointerDown: ({ pointerType }: { pointerType: string }) => {
      if (pointerType === "mouse") {
        // Else it is told again once the pointer has rested, after what it loaded was already used.
        stop();
        onRest?.();
      }
    },
  };
};
