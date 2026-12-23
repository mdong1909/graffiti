import { tint, tintText } from "@graffiti/shared/theme/color.ts";
import { Text } from "@mantine/core";
import type { ReactNode } from "react";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { ReferenceHoverCard } from "../ReferenceHoverCard.tsx";
import { teamInitials, useIdentity } from "./identity.tsx";
import type { IdentityTeam } from "./identity.tsx";

/**
 * A team's mark: its uploaded icon, the glyph it picked, or its initials, on a soft tint of its
 * color. It stands alone: who leads a team is a name beside it (`PersonName`), never a photo on
 * its corner.
 */
export function TeamMark({ team, size = 28 }: { team: IdentityTeam; size?: number | undefined }) {
  return <MarkImage team={team} size={size} />;
}

function MarkImage({ team, size }: { team: IdentityTeam; size: number }) {
  const own = team.icon ? (team.iconColor ?? null) : null;
  const color = team.color;
  // Soft in both schemes, whatever the color: the theme's lightness, a little of its chroma. An
  // icon that names a color of its own is drawn in it.
  const background = own
    ? tint(own)
    : color
      ? `light-dark(oklch(from ${color} 0.93 min(c, 0.035) h), oklch(from ${color} 0.31 min(c, 0.035) h))`
      : undefined;
  const foreground = own
    ? tintText(own)
    : color
      ? `light-dark(oklch(from ${color} 0.42 min(c, 0.08) h), oklch(from ${color} 0.83 min(c, 0.07) h))`
      : undefined;
  return (
    <AccountAvatar
      name={team.name}
      src={team.icon ? null : (team.photo ?? null)}
      size={size}
      style={{
        flexShrink: 0,
        ...(background && { "--avatar-bg": background }),
        ...(foreground && { "--avatar-color": foreground }),
        "--avatar-bd": "none",
      }}
      icon={
        team.icon?.(Math.round(size * 0.5)) ?? (
          <Text span inherit fz={Math.round(size * 0.38)} fw={600} lh={1}>
            {teamInitials(team.name)}
          </Text>
        )
      }
    />
  );
}

/**
 * `children` with the team's hover card, when the app gives teams one. For a row or tile of your
 * own that stands for the team as a whole.
 */
export function TeamCardOn({
  id,
  name,
  children,
}: {
  id: string;
  /** Shown while the card loads. */
  name: string;
  children: ReactNode;
}) {
  const card = useIdentity().teamCard?.({ id, name });
  return card ? (
    <ReferenceHoverCard card={card.card} request={card.request}>
      {children}
    </ReferenceHoverCard>
  ) : (
    children
  );
}
