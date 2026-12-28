import { useNearScreen } from "@graffiti/client/hooks/use-near-screen.ts";
import { usePointerRest } from "@graffiti/client/hooks/use-pointer-rest.ts";
import { Text, UnstyledButton } from "@mantine/core";
import { FileIcon, TagIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { Children, createContext, use, useState } from "react";
import type { ReactNode } from "react";

import { SkeletonBlock } from "../loading/Skeletons.tsx";

import classes from "./FileTile.module.css";

interface FileTileProps {
  name: string;
  /** Its first page, as wide as what it's in. Use `FileTileImage` for an image that loads from a URL. An icon stands in for a file without one. */
  picture?: ReactNode;
  /** In place of its first page, in the middle: what stands for something that isn't a file, like a tender's vendors. */
  preview?: ReactNode;
  /** A badge on the corner of that: how its request for signatures stands. In a phone's row it's at the end. */
  status?: ReactNode;
  /** What's in `preview` only stands behind the status, which takes its place in the middle where there's room. */
  isStatusOnly?: boolean;
  /** Under it, on one line: its `TileTags`, a badge, small text that truncates, or both of those. */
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
  status,
  isStatusOnly = false,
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
    <article
      ref={ref}
      aria-label={name}
      data-opens-file
      className={classes.tile}
      data-status-only={isStatusOnly || undefined}
    >
      <div className={classes.head}>
        <UnstyledButton className={classes.open} title={name} onClick={onOpen} {...rest}>
          <span className={classes.name}>{name}</span>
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

      {status && isNear && <div className={classes.status}>{status}</div>}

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
export function FileTiles({
  isRowOnPhone = false,
  children,
}: {
  /** On a phone, one tile across with its picture small beside its name, rather than two. */
  isRowOnPhone?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={classes.tiles} data-row-on-phone={isRowOnPhone || undefined}>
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

type FileTileImageProps = {
  src: string;
  isPhoto: boolean;
  isCached?: boolean;
  onReady?: (src: string) => void;
};

export const FileTileImage = (props: FileTileImageProps) => (
  <TileImage key={props.src} {...props} />
);

const TileImage = ({ src, isPhoto, isCached, onReady }: FileTileImageProps) => {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  const checkImage = (image: HTMLImageElement | null) => {
    // A server-rendered image can finish before React attaches its listeners.
    if (!image?.complete || state !== "loading") {
      return;
    }

    if (!image.naturalWidth) {
      setState("failed");
      return;
    }

    setState("ready");
    onReady?.(src);
  };

  if (state === "failed") {
    return <FileIcon size={24} className={classes.failed} />;
  }

  return (
    <>
      <img
        ref={checkImage}
        src={src}
        alt=""
        loading="lazy"
        decoding={isCached ? "sync" : "async"}
        data-photo={isPhoto || undefined}
        onLoad={(event) => checkImage(event.currentTarget)}
        onError={() => setState("failed")}
      />
      {state === "loading" && (
        <div className={classes.loading} data-loading-picture>
          <SkeletonBlock height="100%" />
        </div>
      )}
    </>
  );
};
