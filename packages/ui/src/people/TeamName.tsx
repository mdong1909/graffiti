import { Anchor, Text } from "@mantine/core";
import type { AnchorProps } from "@mantine/core";
import { Link } from "@void/react";

import { InsideLink, useInsideLink } from "../InsideLink.tsx";
import { useIdentity } from "./identity.tsx";
import type { IdentityTeam } from "./identity.tsx";
import { nameAvatarSize, nameMarkStyle } from "./nameSize.ts";
import { TeamCardOn, TeamMark } from "./TeamMark.tsx";

import classes from "./PersonName.module.css";

/**
 * A team's name, linking to its page with its hover card (`IdentityProvider`). Fits inline in
 * text; without a page for teams, or inside a link already (`InsideLink`), it's plain text.
 * `mark` puts its mark before the name, 2px smaller than a person's avatar at the same size.
 */
export function TeamName({
  team,
  hoverCard = true,
  mark = false,
  size,
  inherit = !size,
  fw = 500,
  c = "var(--mantine-color-text)",
  className,
}: {
  team: IdentityTeam;
  /** Off inside something that already opens its card. */
  hoverCard?: boolean | undefined;
  /** Its mark before the name, as `PersonName` draws a person's avatar. */
  mark?: boolean | undefined;
  size?: AnchorProps["size"] | undefined;
  inherit?: boolean | undefined;
  fw?: number | undefined;
  c?: string | undefined;
  className?: string | undefined;
}) {
  const insideLink = useInsideLink();
  const href = useIdentity().teamHref?.(team.id);
  const markSize = nameAvatarSize(size) - 2;
  const shared = {
    ...(size !== undefined && { size }),
    inherit,
    fw,
    c,
    className:
      [mark && `${classes.root} ${classes.team}`, className].filter(Boolean).join(" ") || undefined,
    ...(mark && { style: nameMarkStyle(markSize) }),
  };
  const content = mark ? (
    <>
      <TeamMark team={team} size={markSize} />
      <span className={classes.text}>{team.name}</span>
    </>
  ) : (
    team.name
  );
  const name =
    href && !insideLink ? (
      // With a mark, only the name underlines on hover (`a.root:hover .text`), not its initials.
      <Anchor component={Link} href={href} {...(mark && { underline: "never" })} {...shared}>
        <InsideLink>{content}</InsideLink>
      </Anchor>
    ) : (
      <Text span {...shared}>
        {content}
      </Text>
    );
  return hoverCard ? (
    <TeamCardOn id={team.id} name={team.name}>
      {name}
    </TeamCardOn>
  ) : (
    name
  );
}
