import { usePointerRest } from "@graffiti/client/hooks/use-pointer-rest.ts";
import type { BadgeTone } from "@graffiti/shared/badgeTone.ts";
import { Text, UnstyledButton } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { AppLink } from "../AppLink.tsx";
import { Badge } from "../Badge.tsx";
import { Mark } from "../Mark.tsx";
import type { MarkColor } from "../Mark.tsx";
import { RelativeTime } from "../RelativeTime.tsx";

import classes from "./PostCard.module.css";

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

export type PostThing = {
  icon: Icon;
  color: MarkColor;
  title: string;
  /** What else happened to it, a line each. */
  lines: ReadonlyArray<{ id: string; text: ReactNode }>;
  /** Where it stands. */
  state: { label: string; tone: BadgeTone } | null;
  /** Opens it here, in place of `href`. */
  onOpen?: (() => void) | undefined;
  /** The pointer rests on it or presses it, so what it opens can start loading. */
  onAboutToOpen?: (() => void) | undefined;
  /** Null when it can't be opened. */
  href: string | null;
};

type PostCardProps = {
  /** Who did it: an `AccountAvatar` of `POST_FACE_SIZE`, or a `Mark` when nobody did. */
  face: ReactNode;
  /** What happened, in a sentence. */
  title: ReactNode;
  at: number;
  /** What kind of thing happened, beside the time. */
  icon?: Icon | undefined;
  /** What someone typed. */
  words?: string | null | undefined;
  /** One runs across the card. Several are an album, of which `ALBUM_SIZE` show. */
  pictures?: ReadonlyArray<PostPicture> | undefined;
  /** How many the album has, when that's more than it was given. */
  pictureCount?: number | undefined;
  /** What it's about, under its picture or in a frame of its own. */
  thing?: PostThing | undefined;
  /** What people made of it: a `PostTalk`. */
  children?: ReactNode;
};

export const POST_FACE_SIZE = 40;
export const ALBUM_SIZE = 4;

/** Something that happened, as a card in a feed: who did it, a picture from edge to edge, and what people made of it. */
export function PostCard({
  face,
  title,
  at,
  icon: KindIcon,
  words,
  pictures = [],
  pictureCount = pictures.length,
  thing,
  children,
}: PostCardProps) {
  const [first] = pictures;
  const isAlbum = pictureCount > 1;

  return (
    <article className={classes.post}>
      <header className={classes.head}>
        {face}
        <div className={classes.headWords}>
          <Text size="sm" lh={1.35}>
            {title}
          </Text>
          <Text component="div" size="xs" c="dimmed" className={classes.when}>
            <RelativeTime at={at} />
            {KindIcon && <KindIcon size={12} weight="bold" aria-hidden />}
          </Text>
        </div>
      </header>

      {words && (
        <Text size="sm" className={classes.words}>
          {words}
        </Text>
      )}

      {isAlbum && first && (
        <div className={classes.album} data-count={Math.min(pictures.length, ALBUM_SIZE)}>
          {pictures.slice(0, ALBUM_SIZE).map((picture, index) => (
            <Picture
              key={picture.id}
              {...picture}
              more={index === ALBUM_SIZE - 1 ? pictureCount - ALBUM_SIZE : 0}
            />
          ))}
        </div>
      )}
      {!isAlbum && first && <Picture {...first} isWide />}

      {thing && <Thing {...thing} hasPicture={first !== undefined} />}

      {children}
    </article>
  );
}

type PictureProps = Omit<PostPicture, "id"> & {
  isWide?: boolean;
  /** How many more there are than the album shows. */
  more?: number;
};

function Picture({
  label,
  picture,
  onOpen,
  onAboutToOpen,
  isWide = false,
  more = 0,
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
      aria-label={`Open ${label}`}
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

function Thing({
  icon,
  color,
  title,
  lines,
  state,
  onOpen,
  onAboutToOpen,
  href,
  hasPicture,
}: PostThing & { hasPicture: boolean }) {
  const rest = usePointerRest(onAboutToOpen);
  const content = (
    <>
      {!hasPicture && <Mark icon={icon} color={color} />}
      <span className={classes.thingWords}>
        <Text component="span" display="block" size="sm" fw={600} truncate>
          {title}
        </Text>
        {lines.map(({ id, text }) => (
          <Text key={id} component="span" display="block" size="xs" c="dimmed" truncate>
            {text}
          </Text>
        ))}
      </span>
      {state && (
        <Badge tone={state.tone} size="xs">
          {state.label}
        </Badge>
      )}
    </>
  );
  const look = {
    className: classes.thing,
    "data-under-picture": hasPicture || undefined,
  };

  if (onOpen) {
    return (
      <UnstyledButton {...look} data-opens onClick={onOpen} {...rest}>
        {content}
      </UnstyledButton>
    );
  }

  return href === null ? (
    <div {...look}>{content}</div>
  ) : (
    <AppLink {...look} data-opens href={href}>
      {content}
    </AppLink>
  );
}
