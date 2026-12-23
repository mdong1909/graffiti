// @ts-nocheck -- it reads records, and there is no server to type them yet

import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { Pending } from "@graffiti/ui/loading/Pending";
import { PersonCardBody } from "@graffiti/ui/people/PersonCardBody";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { useFateClient, useRequest, useView } from "react-fate";

import { PresenceText } from "../presence/PresenceDot.tsx";
import { HandleEmoji } from "./HandleEmoji.tsx";
import { isMissing } from "./missing.ts";
import { profileHref } from "./person.ts";
import { PersonAvailability } from "./PersonAvailability.tsx";
import { PersonAvatar } from "./PersonAvatar.tsx";
import { PersonPlace } from "./PersonPlace.tsx";
import { TeamName } from "./TeamName.tsx";
import { PersonCardView, PersonRowView } from "./views.ts";

/**
 * Someone's card: their photo, name, title, team and facts. The hover
 * card shows it (`PersonHoverCard`), and so does a mention standing alone on its line. It reads
 * fate and draws `@graffiti/ui/people`'s `PersonCardBody`, the same card other apps draw from a
 * Graffiti answer, adding what only Graffiti has live: who's online, their profile emoji, and their
 * calendar. Until their card loads it shows what fate already has for them, then a
 * skeleton.
 */
export function PersonCard({ username, name }: { username: string; name: string }) {
  return (
    <QuietErrorBoundary
      name="PersonCard"
      fallback={
        <PersonCardBody
          person={{ username, name, title: null }}
          avatar={null}
          handle={<PresenceText username={username} />}
          facts={null}
        />
      }
    >
      <Pending fallback={<CardPlaceholder username={username} name={name} />}>
        <CardBody username={username} name={name} />
      </Pending>
    </QuietErrorBoundary>
  );
}

/**
 * The card drawn from whatever fate already has for them, read by username: once someone has
 * shown up in any list, their avatar, name, title and facts show at once, and only pronouns,
 * team and the badges wait for the network. Anyone not seen yet gets the skeleton: their
 * initials, a bar for their title, and the facts' bars.
 */
function CardPlaceholder({ username, name }: { username: string; name: string }) {
  const fate = useFateClient();
  const data = fate.peekView(PersonRowView, fate.ref("Person", username, PersonRowView))?.data;
  if (!data) {
    return (
      <PersonCardBody
        person={{ username, name, title: undefined }}
        avatar={
          <PersonAvatar person={{ name, email: null, hasPhoto: false }} size={48} linked={false} />
        }
        handle={<PresenceText username={username} />}
        facts={<PersonPlace timeZone={undefined} location={undefined} />}
      />
    );
  }
  const localTime = data.isOnLeave ? null : data.timeZone;
  return (
    <PersonCardBody
      person={{
        username: data.id,
        name: data.name ?? data.id,
        title: data.title,
        onLeave: data.isOnLeave,
      }}
      href={profileHref(data.id)}
      avatar={<PersonAvatar person={data} size={48} linked={false} style={{ flexShrink: 0 }} />}
      handle={<PresenceText username={data.id} offlineOnly />}
      facts={
        (localTime || data.location) && (
          <PersonPlace timeZone={localTime} location={data.location} />
        )
      }
    />
  );
}

/**
 * Someone People doesn't know (they've left, or a typed `~username` is wrong) shows the name the
 * link gave, with no link to a profile that isn't there. fate remembers they're missing, so the
 * card asks once rather than on every retry.
 */
function CardBody({ username, name }: { username: string; name: string }) {
  const fate = useFateClient();
  const { person } = useRequest({ person: { id: username, view: PersonCardView } });
  const missing = isMissing(fate, PersonCardView, person);
  const data = useView(PersonCardView, missing ? undefined : (person ?? undefined));
  if (missing || !person || !data) {
    // Missing, or the viewer hasn't connected People: show what the link knew, linking to a
    // profile only for someone who may have one.
    return (
      <PersonCardBody
        person={{ username, name, title: null }}
        href={missing ? null : profileHref(username)}
        avatar={null}
        handle={<PresenceText username={username} />}
        facts={null}
      />
    );
  }
  const self = data.relationship?.kind === "self";
  // On a card their time says whether they're around, and someone on leave isn't.
  const localTime = data.isOnLeave ? null : data.timeZone;
  return (
    <PersonCardBody
      person={{
        username,
        name: data.name ?? name,
        title: data.title,
        pronouns: data.pronouns,
        relationship: data.relationship,
        onLeave: data.isOnLeave,
      }}
      href={profileHref(username)}
      avatar={<PersonAvatar person={data} size={48} linked={false} style={{ flexShrink: 0 }} />}
      handle={
        <>
          <HandleEmoji emoji={data.emoji} />
          <PresenceText username={username} offlineOnly />
        </>
      }
      team={data.team && <TeamName team={data.team} mark />}
      facts={
        (localTime || data.location) && (
          <>
            <PersonPlace timeZone={localTime} location={data.location} />
            {!self && <PersonAvailability username={username} />}
          </>
        )
      }
    />
  );
}
