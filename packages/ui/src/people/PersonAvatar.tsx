import { failedPhotos } from "@graffiti/client/people/failedPhotos.ts";
import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";
import { Anchor } from "@mantine/core";
import type { AvatarProps } from "@mantine/core";
import { useCallback, useSyncExternalStore } from "react";
import type { ReactNode } from "react";

import { AccountAvatar, avatarPixels } from "../AccountAvatar.tsx";
import type { AvatarHere } from "../AccountAvatar.tsx";
import { AppLink } from "../AppLink.tsx";
import { useInsideLink } from "../InsideLink.tsx";
import { AvatarPresence } from "../presence/AvatarPresence.tsx";
import { ReferenceHoverCard } from "../ReferenceHoverCard.tsx";
import { personPhotoSrc, useIdentity } from "./identity.tsx";
import type { IdentityPerson } from "./identity.tsx";

export type PersonAvatarProps = {
  /** Who to draw, or `null` for someone unknown (a deleted account), drawn as "?". */
  person: IdentityPerson | null;
  size?: AvatarProps["size"] | undefined;
  /** Their online dot while they're online or idle; off for the viewer's own avatar. */
  presence?: boolean | undefined;
  /**
   * Links to their page and opens their hover card. On unless it sits inside a link already
   * (`InsideLink`: a `ListRow`, a `Tile`, a `PersonName`). Pass `false` inside a link or button
   * of your own, and where it would only lead to the page it's on.
   */
  linked?: boolean | undefined;
  /**
   * Puts the link in the tab order. Off by default, since a name beside the avatar usually links
   * to the same page; turn it on where none does.
   */
  focusable?: boolean | undefined;
  /**
   * Draws around the avatar, inside its link, like an app's badge on its corner; `pixels` is the
   * avatar's width.
   */
  decorate?: ((avatar: ReactNode, pixels: number) => ReactNode) | undefined;
  /** A photo to draw instead of theirs, like one picked and not saved yet. */
  photo?: string | null | undefined;
  /** Marks them as here, on the same thing as you, as `AccountAvatar`'s `here` does. */
  here?: AvatarHere | undefined;
} & Omit<AvatarProps, "src" | "name" | "children" | "size">;

const UNKNOWN: IdentityPerson = { id: null, name: "?" };

export { avatarPixels };

/**
 * A person's photo, falling back to their initials in their color when there's none or it fails
 * to load, with their online dot, the app's badge, and a link to their page with their hover card.
 */
export function PersonAvatar({
  person: given,
  size = 28,
  presence = true,
  linked,
  focusable = false,
  decorate,
  photo,
  ...props
}: PersonAvatarProps) {
  const person = given ?? UNKNOWN;
  const app = useIdentity();
  const insideLink = useInsideLink();
  const pixels = avatarPixels(size);
  const src = photo === undefined ? personPhotoSrc(person, pixels) : photo;
  const failed = useSyncExternalStore(
    failedPhotos.subscribe,
    () => src !== null && failedPhotos.has(src),
    () => false,
  );
  const checkLoaded = useCallback(
    (root: HTMLSpanElement | null) => {
      const img = root?.querySelector("img");
      if (src && img?.complete && img.naturalWidth === 0) {
        failedPhotos.add(src);
      }
    },
    [src],
  );
  const avatar = (
    <AccountAvatar
      ref={checkLoaded}
      src={failed ? null : src}
      name={person.name}
      size={size}
      {...(person.color && { variant: "light", color: "accent" })}
      {...(!given && { variant: "default" })}
      {...props}
      {...(person.color && {
        className: props.className ? `${ACCENT_CLASS} ${props.className}` : ACCENT_CLASS,
        style: [accentStyle(person.color), props.style],
      })}
      imageProps={{
        ...props.imageProps,
        onError: (event) => {
          if (src) {
            failedPhotos.add(src);
          }
          props.imageProps?.onError?.(event);
        },
      }}
    />
  );
  const href =
    person.handle && (linked ?? !insideLink) ? app.personHref?.(person.handle) : undefined;
  const withPresence =
    presence && person.handle ? (
      // A link can't hold the dot's tip, which is focusable; its hover card says the same.
      <AvatarPresence
        id={person.handle}
        avatar={pixels}
        tip={insideLink || href ? false : undefined}
      >
        {avatar}
      </AvatarPresence>
    ) : (
      avatar
    );
  const shown = decorate ? decorate(withPresence, pixels) : withPresence;
  if (!person.id || !href) {
    return shown;
  }
  return (
    <PersonCardOn id={person.id} name={person.name} handle={person.handle} position="right-start">
      <Anchor
        component={AppLink}
        href={href}
        aria-label={person.name}
        tabIndex={focusable ? undefined : -1}
        display="flex"
        // The avatar's own size even in a row that stretches its items, so the link and the
        // online dot's corner stay on the avatar.
        style={{ flexShrink: 0, width: "fit-content", height: "fit-content" }}
      >
        {shown}
      </Anchor>
    </PersonCardOn>
  );
}

/**
 * `children` with the person's hover card, when the app gives people one. For a row or tile of
 * your own that stands for the person as a whole.
 */
export function PersonCardOn({
  id,
  name,
  handle,
  position,
  children,
}: {
  id: string;
  /** Shown while the card loads. */
  name: string;
  /** Their page's, which an app may read the card by. */
  handle?: string | null | undefined;
  position?: "bottom-start" | "right-start" | undefined;
  children: ReactNode;
}) {
  const card = useIdentity().personCard?.({ id, name, handle });
  return card ? (
    <ReferenceHoverCard card={card.card} request={card.request} position={position}>
      {children}
    </ReferenceHoverCard>
  ) : (
    children
  );
}
