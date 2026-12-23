// @ts-nocheck -- it reads records, and there is no server to type them yet

import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { InlineReference } from "@graffiti/ui/InlineReference";
import { TeamMention as SharedTeamMention } from "@graffiti/ui/people/TeamMention";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { UsersThreeIcon } from "@phosphor-icons/react";
import { Suspense } from "react";
import { useFateClient, useRequest, useView } from "react-fate";

import { isMissing } from "./missing.ts";
import { identityTeam } from "./team.tsx";
import { TeamAvatarView } from "./views.ts";

/**
 * A team mentioned in the middle of a sentence: its mark and name, linking to its page, with its
 * card on hover. Until Graffiti has the team, the name the text gave stands with a team icon. A
 * team Graffiti doesn't know is asked for once and its name is text, with no link.
 */
export function TeamMention({ slug, name }: { slug: string; name: string }) {
  const plain = <Mention slug={slug} name={name} />;
  return (
    <QuietErrorBoundary name="TeamMention" fallback={plain}>
      <Suspense fallback={plain}>
        <TeamMentionWithMark slug={slug} name={name} />
      </Suspense>
    </QuietErrorBoundary>
  );
}

function TeamMentionWithMark({ slug, name }: { slug: string; name: string }) {
  const fate = useFateClient();
  const { team: ref } = useRequest({ team: { id: slug, view: TeamAvatarView } });
  const missing = isMissing(fate, TeamAvatarView, ref);
  const team = useView(TeamAvatarView, missing ? undefined : (ref ?? undefined));
  if (missing) {
    // No team page to link to or show a card for.
    return <InlineReference state="pending" mark={<UsersThreeIcon weight="bold" />} label={name} />;
  }
  if (!team) {
    return <Mention slug={slug} name={name} />;
  }
  return (
    <SharedTeamMention
      team={identityTeam({
        name: team.name,
        slug,
        iconVersion: team.iconVersion,
        color: team.color,
      })}
      short={`+${slug}`}
    />
  );
}

/** Before the team's record arrives: the name as written, linking to its page with its card. */
function Mention({ slug, name }: { slug: string; name: string }) {
  return <SharedTeamMention team={{ id: slug, name }} pending />;
}
