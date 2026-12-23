import type { AnchorProps, MantineSize } from "@mantine/core";
import type { CSSProperties } from "react";

/** The avatar sized to the text it sits in: 16px in an xs line, 18px in an sm one. */
const AVATAR_SIZES: Record<MantineSize, number> = { xs: 16, sm: 18, md: 20, lg: 22, xl: 24 };

/** Text that inherits its size is nearly always a sentence or fact at the body's sm size. */
const INHERITED_AVATAR_SIZE = AVATAR_SIZES.sm;

function isMantineSize(size: AnchorProps["size"]): size is MantineSize {
  return typeof size === "string" && Object.hasOwn(AVATAR_SIZES, size);
}

/** A person's avatar size for a name at `size`; a team's mark is 2px smaller. */
export function nameAvatarSize(size: AnchorProps["size"]): number {
  return isMantineSize(size) ? AVATAR_SIZES[size] : INHERITED_AVATAR_SIZE;
}

/** Tells a name's text how tall the avatar or mark before it is, so the two sit level. */
export function nameMarkStyle(mark: number): CSSProperties & Record<"--name-mark", string> {
  return { "--name-mark": `${mark}px` };
}
