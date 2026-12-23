// @ts-nocheck -- it reads records, and there is no server to type them yet

import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { Pending } from "@graffiti/ui/loading/Pending";
import { PlaceholderText } from "@graffiti/ui/loading/Placeholder";
import { TeamCardBody } from "@graffiti/ui/people/TeamCardBody";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { Stack, Text } from "@mantine/core";
import { useFateClient, useRequest, useView } from "react-fate";

import { isMissing } from "./missing.ts";
import { PersonName } from "./PersonName.tsx";
import { teamHref } from "./team.tsx";
import { TeamMark } from "./TeamMark.tsx";
import { TeamName } from "./TeamName.tsx";
import { PersonRowView, TeamAvatarView, TeamCardView, TeamLeadRowView } from "./views.ts";

/**
 * A team's card: its mark, name and lead, size, what it's about, what it's part of, and where it is. The
 * hover card shows it (`TeamHoverCard`), and so does a mention standing alone on its line. It
 * reads fate and draws `@graffiti/ui/people`'s `TeamCardBody`, the same card other apps draw from a
 * Graffiti answer. Until its card loads it shows the mark and name fate already has.
 */
export function TeamCard({ slug, name }: { slug: string; name: string }) {
  return (
    <QuietErrorBoundary name="TeamCard" fallback={<CachedHeader slug={slug} name={name} />}>
      <Pending
        fallback={
          <Stack gap="sm">
            <CachedHeader slug={slug} name={name} />
            {/* What it's about, as the loaded card's lines. */}
            <Text size="sm">
              <PlaceholderText width="100%" />
              <PlaceholderText width="70%" />
            </Text>
          </Stack>
        }
      >
        <CardBody slug={slug} name={name} />
      </Pending>
    </QuietErrorBoundary>
  );
}

/** The card's header from whatever fate already has for the team, read by slug. */
function CachedHeader({ slug, name }: { slug: string; name: string }) {
  const fate = useFateClient();
  // Rows and cards both spread in the mark's view, so it's there for a team seen in either.
  const data = fate.peekView(TeamAvatarView, fate.ref("Team", slug, TeamAvatarView))?.data;
  // Plain data: what `peekView` returns isn't a ref `TeamMark` could read.
  return (
    <TeamCardBody
      team={{ slug, name: data?.name ?? name }}
      href={teamHref(slug)}
      mark={
        <TeamMark
          team={data ? { name: data.name, slug, iconVersion: data.iconVersion } : { name, slug }}
          size={48}
        />
      }
    />
  );
}

/**
 * A slug Backstage doesn't know shows the name the link gave. fate remembers it's missing, so the
 * card asks once rather than on every retry.
 */
function CardBody({ slug, name }: { slug: string; name: string }) {
  const fate = useFateClient();
  const { team } = useRequest({ team: { id: slug, view: TeamCardView } });
  const missing = isMissing(fate, TeamCardView, team);
  const data = useView(TeamCardView, missing ? undefined : (team ?? undefined));
  const lead = useView(TeamLeadRowView, data?.lead ?? undefined);
  // Spreads aren't recursive: the person's row view, which spreads in their name's, comes first.
  const leadPerson = useView(PersonRowView, lead?.person ?? undefined);
  if (missing || !team || !data) {
    return (
      <TeamCardBody
        team={{ slug, name }}
        href={teamHref(slug)}
        mark={<TeamMark team={{ name, slug }} size={48} />}
      />
    );
  }
  return (
    <TeamCardBody
      team={{
        slug,
        name: data.name,
        kindLabel: data.kindLabel,
        memberCount: data.memberCount,
        childCount: data.childCount,
        about: data.about,
        relationship: data.relationship,
        place: data.place,
      }}
      href={teamHref(slug)}
      mark={<TeamMark team={data} size={48} />}
      parent={data.parent && <TeamName team={data.parent} mark />}
      lead={leadPerson && <PersonName person={leadPerson} size="xs" c="dimmed" fw={400} />}
    />
  );
}
