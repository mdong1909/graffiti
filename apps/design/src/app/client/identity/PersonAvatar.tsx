import { useInOverlapStack } from "@graffiti/client/overlapStackContext.ts";
import type { AvatarHere } from "@graffiti/ui/AccountAvatar";
import { PersonAvatar as SharedPersonAvatar } from "@graffiti/ui/people/PersonAvatar";
import type { AvatarProps } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";
import { useView } from "react-fate";

import { AvatarEmoji } from "./AvatarEmoji.tsx";
import { identityPerson, isPersonRef, profileUsername } from "./person.ts";
import type { PersonLike, PersonRef } from "./person.ts";
import { useLookedUpPerson } from "./useLookedUpPerson.ts";
import { PersonAvatarView } from "./views.ts";

import styles from "./PersonAvatar.module.css";

type Props = {
  /**
   * A fate ref carrying `PersonAvatarView`, plain data for people that aren't fate records, or
   * `null` for someone unknown (a deleted account), drawn as "?".
   */
  person: PersonRef | PersonLike | null;
  size?: AvatarProps["size"];
  /** Their presence dot (online or away); off for the signed-in user's own avatar. */
  presence?: boolean;
  /**
   * Links to their profile and opens their hover card, for anyone with a profile. On unless it
   * sits inside a shared link (`ListRow`, `Tile`, `InlineReference`, `ResultLink`, `PersonName`),
   * which marks itself with `InsideLink`. Pass `false` inside a link or button of your own, and
   * where it would only lead to the page it is on.
   */
  linked?: boolean;
  /**
   * Puts the link in the tab order. Off by default, because a name beside the avatar
   * usually links to the same profile; turn it on where none does.
   */
  focusable?: boolean;
  /**
   * Their profile emoji on the top-right corner, from 20px up. Off in an `OverlapStack`,
   * where it would run into the next one.
   */
  emoji?: boolean;
  /** Fills the emoji's corner when they have none, like the add button on your own profile. */
  emojiSlot?: ReactNode;
  /** A photo to draw instead of theirs, like one picked in Edit profile and not saved yet. */
  photo?: string | null | undefined;
  /** Marks them as here, on the same thing as you, as `AccountAvatar`'s `here` does. */
  here?: AvatarHere | undefined;
} & Omit<AvatarProps, "src" | "name" | "children">;

/** Someone unknown: no profile, no photo, and "?" for initials. */
const UNKNOWN_PERSON: PersonLike = { name: "?", email: null, hasPhoto: false };

/**
 * A person's photo, falling back to initials when there's none or it fails to load: the app's
 * `AccountAvatar` with their presence, emoji, and a link to their profile.
 */
export function PersonAvatar({ person, ...props }: Props) {
  if (person === null) {
    return <AvatarImage person={UNKNOWN_PERSON} {...props} />;
  }
  if (isPersonRef(person)) {
    return <AvatarFromRef person={person} {...props} />;
  }
  const username = profileUsername(person);
  return person.hasPhoto === "unknown" && username && props.photo === undefined ? (
    <AvatarLookingUp person={person} username={username} {...props} />
  ) : (
    <AvatarImage person={person} {...props} />
  );
}

function AvatarFromRef({ person, ...props }: Omit<Props, "person"> & { person: PersonRef }) {
  const data = useView(PersonAvatarView, person);
  return (
    <AvatarImage
      person={{
        name: data.name ?? data.id,
        email: data.email,
        username: data.id,
        hasPhoto: data.hasPhoto,
        photoVersion: data.photoVersion,
        emoji: data.emoji,
        color: data.color,
      }}
      {...props}
    />
  );
}

/**
 * Someone a source names without saying whether they have a photo: their initials, then their
 * record read by username (`useLookedUpPerson`), and their photo fading in over the initials once
 * it loads.
 */
function AvatarLookingUp({
  person,
  username,
  ...props
}: Omit<Props, "person"> & { person: PersonLike; username: string }) {
  const found = useLookedUpPerson(person, username);
  // Fade in only a photo that arrives after the initials drew, never one known from the start.
  const [fades] = useState(!found.known);
  const [loaded, setLoaded] = useState(false);
  return (
    <AvatarImage
      person={found.person}
      {...props}
      {...(fades && {
        classNames: { image: loaded ? `${styles.lookedUp} ${styles.loaded}` : styles.lookedUp },
        imageProps: {
          ...props.imageProps,
          onLoad: (event) => {
            setLoaded(true);
            props.imageProps?.onLoad?.(event);
          },
        },
      })}
    />
  );
}

function AvatarImage({
  person,
  emoji = true,
  emojiSlot,
  ...props
}: Omit<Props, "person"> & { person: PersonLike }) {
  const username = profileUsername(person);
  const showEmoji = !useInOverlapStack() && emoji;
  return (
    <SharedPersonAvatar
      person={identityPerson(person)}
      {...props}
      {...(showEmoji && {
        decorate: (avatar, pixels) => (
          <AvatarEmoji emoji={person.emoji} size={pixels} slot={emojiSlot}>
            {avatar}
          </AvatarEmoji>
        ),
      })}
    />
  );
}
