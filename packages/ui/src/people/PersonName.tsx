import { useOnline } from "@graffiti/client/presence/useOnline.ts";
import { Anchor, Text } from "@mantine/core";
import type { AnchorProps } from "@mantine/core";
import { Link } from "@void/react";
import type { ReactNode } from "react";

import { InsideLink, useInsideLink } from "../InsideLink.tsx";
import { PersonShortName } from "../PersonShortName.tsx";
import { useIdentity } from "./identity.tsx";
import type { IdentityPerson, IdentityTeam } from "./identity.tsx";
import { nameAvatarSize, nameMarkStyle } from "./nameSize.ts";
import { PersonAvatar, PersonCardOn } from "./PersonAvatar.tsx";
import { TeamName } from "./TeamName.tsx";

import classes from "./PersonName.module.css";

export type PersonNameProps = {
  person: IdentityPerson;
  /**
   * Their avatar before the name, sized to the text. Off only where a larger photo of the same
   * person sits beside the name already: a row, a post, a comment, an activity line.
   */
  avatar?: boolean | undefined;
  /** Their team's mark and name after theirs, dimmed. */
  team?: IdentityTeam | null | undefined;
  /** Off inside something that already opens their card, like a row. */
  hoverCard?: boolean | undefined;
  /**
   * Their first name alone beside a 20px avatar, with their full name in their hover card (a tip
   * without one), for a strip of people where full names would crowd it, like who's viewing.
   */
  short?: boolean | undefined;
  /** Their online dot on the avatar while they're online or idle, read live. */
  presence?: boolean | undefined;
  /** Shown in place of the name, like an activity line's photo and name. */
  children?: ReactNode | undefined;
  /** The text's size, which sizes the avatar; inherited when left out. */
  size?: AnchorProps["size"] | undefined;
  /**
   * The words before them in a sentence ("by", "Reported by"), kept on the avatar's line and as
   * far from it as the avatar is from the name. A plain space before an avatar reads too tight.
   */
  before?: ReactNode | undefined;
} & Omit<AnchorProps, "children" | "size">;

/**
 * A person's avatar and name, linking to their page with their hover card (`IdentityProvider`).
 * Fits inline in text. Inside a link already (`InsideLink`: a `ListRow`, a `ResultLink`), it keeps
 * the card but isn't a second link. Someone without an id (an outside sender) gets their initials
 * and their name as plain text, with no link or card.
 */
export function PersonName({ before, ...props }: PersonNameProps) {
  const name = <NameLink {...props} />;
  if (before === undefined) {
    return name;
  }
  return props.avatar === false ? (
    <>
      {before} {name}
    </>
  ) : (
    <span className={classes.withBefore}>
      <span className={classes.before}>{before}</span>
      {name}
    </span>
  );
}

function NameLink({
  person,
  team = null,
  avatar = true,
  hoverCard = true,
  short = false,
  presence = false,
  children,
  size,
  inherit = !size,
  fw = 500,
  c = "var(--mantine-color-text)",
  className,
  style,
  ...props
}: Omit<PersonNameProps, "before">) {
  const app = useIdentity();
  const insideLink = useInsideLink();
  const avatarSize = nameAvatarSize(size);
  const href = person.handle ? app.personHref?.(person.handle) : undefined;
  const carded = Boolean(person.id && hoverCard && app.personCard);
  const shown = children ?? person.name;
  const content = short ? (
    <ShortName person={person} presence={presence} named={carded} />
  ) : avatar ? (
    <>
      <PersonAvatar
        person={person}
        size={avatarSize}
        linked={false}
        presence={presence}
        className={classes.avatar}
      />
      <span className={classes.text}>{shown}</span>
    </>
  ) : (
    shown
  );
  const rootClass =
    [avatar && !short && classes.root, className].filter(Boolean).join(" ") || undefined;
  const rootStyle = avatar && !short ? [nameMarkStyle(avatarSize), style] : style;
  const name =
    href && !insideLink ? (
      <Anchor
        component={Link}
        href={href}
        {...(size !== undefined && { size })}
        inherit={inherit}
        fw={fw}
        c={c}
        // The name alone underlines on hover, not the avatar's initials.
        {...((avatar || short) && { underline: "never" })}
        className={rootClass}
        style={rootStyle}
        {...props}
      >
        <InsideLink>{content}</InsideLink>
      </Anchor>
    ) : (
      <Text
        span
        {...(size !== undefined && { size })}
        inherit={inherit}
        fw={fw}
        c={c}
        className={rootClass}
        style={rootStyle}
        {...props}
      >
        {content}
      </Text>
    );
  const withCard =
    person.id && hoverCard ? (
      <PersonCardOn id={person.id} name={person.name} handle={person.handle}>
        {name}
      </PersonCardOn>
    ) : (
      name
    );
  return team ? (
    <span className={classes.withTeam}>
      {withCard}
      {/* Their team after their name: its mark, then its name, dimmed. */}
      <TeamName team={team} mark size={size} inherit={inherit} c="dimmed" />
    </span>
  ) : (
    withCard
  );
}

/**
 * Their first name beside their avatar, with their online dot. `named` when their hover card
 * already says their full name, so there's no tip as well.
 */
function ShortName({
  person,
  presence,
  named,
}: {
  person: IdentityPerson;
  presence: boolean;
  named: boolean;
}) {
  const status = useOnline(presence ? (person.handle ?? null) : null)?.status ?? "offline";
  return (
    <PersonShortName
      name={person.name}
      avatar={<PersonAvatar person={person} size={20} linked={false} presence={false} />}
      presence={status === "online" ? "active" : status}
      {...(named && { tip: null })}
    />
  );
}
