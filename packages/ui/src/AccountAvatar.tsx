import type { AvatarHere } from "@graffiti/shared/avatarHere.ts";
import { avatarInitials } from "@graffiti/shared/initials.ts";
import { nameColor } from "@graffiti/shared/people/profile-color.ts";
import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";
import { Avatar } from "@mantine/core";
import type { AvatarProps } from "@mantine/core";
import type { ReactNode, Ref } from "react";

import { usePlaceholder } from "./loading/Placeholder.tsx";

export type { AvatarHere } from "@graffiti/shared/avatarHere.ts";

export { avatarInitials };

/** Mantine's avatar sizes in pixels, for avatars sized by name. */
const NAMED_SIZES = new Map([
  ["xs", 16],
  ["sm", 26],
  ["md", 38],
  ["lg", 56],
  ["xl", 84],
]);

/** An avatar's width in pixels, for one sized by name or number. */
export function avatarPixels(size: number | string): number {
  return typeof size === "number" ? size : (NAMED_SIZES.get(size) ?? 28);
}

/** Below this width two initials run out of the avatar, so it draws one. */
const TWO_INITIALS_MIN = 20;

type AccountAvatarProps = {
  /**
   * Whose it is: their initials when there's no photo or it fails to load. Inside a
   * `Placeholder`, `undefined` (not known yet) draws a gray shape of the avatar's size.
   */
  name: string | undefined;
  /** Their photo. */
  src?: string | null | undefined;
  /**
   * Drawn instead of the initials when there's no photo: a robot for a bot, or a team's own
   * lettering.
   */
  icon?: ReactNode | undefined;
  size?: AvatarProps["size"] | undefined;
  /**
   * Marks them as here, on the same thing as you: their color as the avatar's own 2px stroke.
   * Idle fades it and drops the color. Leave it out for anyone not here, which is most avatars.
   */
  here?: AvatarHere | undefined;
  ref?: Ref<HTMLSpanElement> | undefined;
} & Omit<AvatarProps, "name" | "src" | "children" | "size">;

/**
 * An account's avatar: its photo, else its initials or an icon, at the theme's sizes and
 * corner. Every avatar in an app is one of these, so they all look alike. An app's own person
 * avatar (with presence, a hover card, and a link) builds on it; use this directly for accounts
 * an app knows only by name, like a commit's author or a settings row's viewer. Decorative: the
 * name beside it carries who it is, so give it an `aria-label` where nothing does.
 *
 * Every part of it is a span or an image, so it can sit in a line of text, even inside a `<p>`
 * (Mantine's `Text`), and still hydrate.
 *
 * Its initials are tinted in a color picked from `name`, so people without a photo tell apart. Give
 * it a `color` where the app knows theirs, or `variant="default"` for gray.
 *
 * While its photo loads it's a plain fill, and its initials show only when there's no photo or it
 * fails, so a face never starts as letters. A photo that fails before the page hydrates has no
 * error handler yet to swap in the initials, so the image carries them as `data-initials`, which
 * the theme draws over the browser's broken image.
 */
export function AccountAvatar({
  name,
  src,
  icon,
  size = 28,
  here,
  ref,
  variant,
  color,
  imageProps,
  style,
  className,
  ...props
}: AccountAvatarProps) {
  const placeholder = usePlaceholder();
  if (name === undefined) {
    return placeholder ? (
      <Avatar
        component="span"
        ref={ref}
        size={size}
        variant="default"
        aria-hidden
        {...props}
        className={className}
        style={style}
        styles={{ placeholder: { background: "var(--graffiti-color-bone)", border: 0 } }}
      >
        {/* Something, so Mantine draws no icon of its own in the gray. */}
        <span />
      </Avatar>
    ) : null;
  }
  const initials = icon
    ? undefined
    : avatarInitials(name, avatarPixels(size) < TWO_INITIALS_MIN ? 1 : 2);
  const isNameColored = !here && !icon && !color && variant !== "default";
  const accent = here?.color ?? (isNameColored ? nameColor(name) : undefined);
  return (
    <Avatar
      component="span"
      ref={ref}
      src={src ?? null}
      alt=""
      size={size}
      variant={variant ?? (accent || color ? "light" : "default")}
      color={color ?? (accent && "accent")}
      imageProps={{
        ...imageProps,
        ...(initials && { "data-initials": initials }),
      }}
      data-initials={initials}
      {...props}
      {...(here && { "data-here": here.idle ? "idle" : "active" })}
      className={accent ? [ACCENT_CLASS, className].filter(Boolean).join(" ") : className}
      style={accent ? [accentStyle(accent), style] : style}
    >
      {icon ?? initials}
    </Avatar>
  );
}
