import { RecipientStatusType } from "@graffiti/client/recipient-type.ts";
import { UNKNOWN_AGENT } from "@graffiti/shared/agentLook.ts";
import type { AgentLook } from "@graffiti/shared/agentLook.ts";
import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { defaultProfileColor } from "@graffiti/shared/people/profile-color.ts";
import { teamPlace } from "@graffiti/shared/people/teamPlace.ts";
import { parseWorkdayTimeZone } from "@graffiti/shared/people/timeZone.ts";
import type { TimeZone } from "@graffiti/shared/people/timeZone.ts";
import { permalinkId } from "@graffiti/shared/permalinks.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { AvatarBadge } from "@graffiti/ui/AvatarBadge";
import { ListRow } from "@graffiti/ui/ListRow";
import { Placeholder } from "@graffiti/ui/loading/Placeholder";
import { Mark } from "@graffiti/ui/Mark";
import { OverlapStack } from "@graffiti/ui/OverlapStack";
import { AgentCardBody } from "@graffiti/ui/people/AgentCardBody";
import { AgentFace } from "@graffiti/ui/people/AgentFace";
import { AgentLine } from "@graffiti/ui/people/AgentLine";
import { AgentLogo } from "@graffiti/ui/people/AgentLogo";
import { AgentMention } from "@graffiti/ui/people/AgentMention";
import { AgentName } from "@graffiti/ui/people/AgentName";
import { AgentOwner } from "@graffiti/ui/people/AgentOwner";
import { AgentPresence } from "@graffiti/ui/people/AgentPresence";
import { EmailChangeDialog } from "@graffiti/ui/people/EmailChangeDialog";
import { FewPeople } from "@graffiti/ui/people/FewPeople";
import { fewPeopleText } from "@graffiti/ui/people/fewPeopleText";
import type { IdentityPerson } from "@graffiti/ui/people/identity";
import { IdentityProvider } from "@graffiti/ui/people/identity";
import { MembersFact } from "@graffiti/ui/people/MembersFact";
import { PeopleDirectory } from "@graffiti/ui/people/PeopleDirectory";
import { PersonAvatar as SharedPersonAvatar } from "@graffiti/ui/people/PersonAvatar";
import { PersonMention as PlainPersonMention } from "@graffiti/ui/people/PersonMention";
import { PersonName as SharedPersonName } from "@graffiti/ui/people/PersonName";
import { PersonPlace } from "@graffiti/ui/people/PersonPlace";
import { RecipientAvatar } from "@graffiti/ui/people/RecipientAvatar";
import type { StackRecipient } from "@graffiti/ui/people/RecipientStack";
import { RecipientStack } from "@graffiti/ui/people/RecipientStack";
import { TeamPlaceLine } from "@graffiti/ui/people/TeamPlaceLine";
import { ZoneTime } from "@graffiti/ui/people/ZoneTime";
import { usePermalinkTarget } from "@graffiti/ui/permalink";
import { PersonShortName } from "@graffiti/ui/PersonShortName";
import { RowList } from "@graffiti/ui/RowList";
import { RowSummary } from "@graffiti/ui/RowSummary";
import { simpleIcon } from "@graffiti/ui/simpleIcon";
import { StatusDotOn } from "@graffiti/ui/StatusDot";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Button, Group, Paper, Stack, Text } from "@mantine/core";
import { HardDrivesIcon, RobotIcon, ShieldCheckIcon, SignatureIcon } from "@phosphor-icons/react";
import { Fragment } from "react";
import type { ReactNode } from "react";
import { FateClient, useView } from "react-fate";
import { siClaude, siGooglegemini } from "simple-icons";

import type { ActivityEvent } from "../../app/client/home/activity.ts";
import { ActivityRows } from "../../app/client/home/ActivityRows.tsx";
import { PREVIEW_PEOPLE } from "../../app/client/home/preview/previewPeople.ts";
import type { PreviewPersonKey } from "../../app/client/home/preview/previewPeople.ts";
import { Byline } from "../../app/client/identity/Byline.tsx";
import { ChatButton } from "../../app/client/identity/ChatButton.tsx";
import { PersonAvatar } from "../../app/client/identity/PersonAvatar.tsx";
import { PersonCard } from "../../app/client/identity/PersonCard.tsx";
import { PersonGrid } from "../../app/client/identity/PersonGrid.tsx";
import { PersonHoverCard } from "../../app/client/identity/PersonHoverCard.tsx";
import { PersonMention } from "../../app/client/identity/PersonMention.tsx";
import { PersonName } from "../../app/client/identity/PersonName.tsx";
import { PersonRow } from "../../app/client/identity/PersonRow.tsx";
import { TeamMark } from "../../app/client/identity/TeamMark.tsx";
import { TeamRow } from "../../app/client/identity/TeamRow.tsx";
import { PersonRowView } from "../../app/client/identity/views.ts";
import { personWhereabouts } from "../../app/client/identity/whereabouts.tsx";
import { googleChatDmUrl } from "../../app/shared/google-chat.ts";
import { ProfileActions } from "../../app/tools/people/ProfileActions.tsx";
import {
  DemoNameView,
  demoFate,
  demoNamed,
  demoPerson,
  demoProfile,
  demoTeam,
  demoUsername,
} from "../demoPeople.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const NAMEY = { name: "Namey McFakerson", email: null, hasPhoto: false };
const FAKEY = { name: "Fakey McFakeface", email: null, hasPhoto: false };
const SIZES = [20, 28, 40, 64];
const NAME_COLOR_PEOPLE = [
  "Namey McFakerson",
  "Fakey McFakeface",
  "Madeup Tan",
  "Priya Shah",
  "Rosa Diaz",
  "Maya Okafor",
  "someone@example.com",
];

/** An agent's sizes, with two model families' logos to show it, as an app's catalog would. */
const AGENT_SIZES = [16, 20, 28, 36, 40] as const;
const ClaudeLogo = simpleIcon(siClaude);
const GeminiLogo = simpleIcon(siGooglegemini);

/** Looks as an app's model catalog gives them: a logo or a letter, the family's color, its name. */
const CLAUDE: AgentLook = {
  icon: ClaudeLogo,
  color: "orange",
  label: "Claude",
};
const GEMINI: AgentLook = { icon: GeminiLogo, color: "blue", label: "Gemini" };
const GLM: AgentLook = { letter: "Z", color: "teal", label: "GLM" };
const KIMI: AgentLook = { letter: "K", color: "yellow", label: "Kimi" };
const QWEN: AgentLook = { letter: "Q", color: "lime", label: "Qwen" };

/**
 * A busy stand-in for a photo, so the notch shows it cuts through an image, not a flat color, and
 * for the picture a role's admins set.
 */
const STAND_IN_PHOTO = `data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><defs><linearGradient id='g' x2='1' y2='1'><stop offset='0' stop-color='orange'/><stop offset='1' stop-color='royalblue'/></linearGradient></defs><rect width='64' height='64' fill='url(#g)'/><circle cx='46' cy='46' r='16' fill='deeppink'/><circle cx='18' cy='20' r='10' fill='white' fill-opacity='.7'/></svg>",
)}`;

/** Roles as a catalog gives them: one by its icon and color, one with a picture its admins set. */
const REVIEWER: AgentLook = { icon: ShieldCheckIcon, color: "red", label: "Security reviewer" };
const CAPTAIN: AgentLook = { color: "indigo", label: "Captain", picture: STAND_IN_PHOTO };

/** Agents as a thread names them, each with its look: two logos, two light colors, and an unknown model. */
const AGENTS: ReadonlyArray<{ name: string; look: AgentLook }> = [
  { name: "Opus 5.5", look: CLAUDE },
  { name: "Gemini 4 Argon", look: GEMINI },
  { name: "Kimi K3", look: KIMI },
  { name: "Qwen 4", look: QWEN },
  { name: "Unknown model", look: UNKNOWN_AGENT },
];

/** Avatar sizes a corner badge is shown on, smallest to largest, and the `Mark`s among them. */
const BADGE_AVATAR_SIZES = [16, 20, 28, 40, 56, 64] as const;
const BADGE_MARK_SIZES = [
  [20, "xs"],
  [28, "sm"],
  [40, "md"],
  [56, "lg"],
] as const;

/** Where a team spread over five countries is. */
const TEAM_MEMBERS = [
  { id: "namey", name: "Namey McFakerson", photo: null },
  { id: "fakey", name: "Fakey McFakeface", photo: null },
  { id: "testy", name: "Testy McTestface", photo: null },
];
const FIVE_COUNTRIES =
  teamPlace([
    "Austin - 405 Comal",
    "Remote - Washington",
    "Lisbon - Office",
    "Remote - Germany",
    "London - Office",
    "Remote - India",
  ]) ?? undefined;

/** A row each of photos, initials, and tinted marks at every size, each wrapped by `on`. */
function BadgedRows({ on }: { on: (size: number, face: ReactNode) => ReactNode }) {
  return (
    <Stack gap="md">
      {(["photo", "initials"] as const).map((face) => (
        <Group key={face} gap="lg" align="center">
          {BADGE_AVATAR_SIZES.map((size) => (
            <Fragment key={size}>
              {on(
                size,
                <AccountAvatar
                  name="Namey McFakerson"
                  src={face === "photo" ? STAND_IN_PHOTO : null}
                  size={size}
                />,
              )}
            </Fragment>
          ))}
        </Group>
      ))}
      <Group gap="lg" align="center">
        {BADGE_MARK_SIZES.map(([size, mark]) => (
          <Fragment key={size}>
            {on(size, <Mark color="grape" size={mark} icon={RobotIcon} />)}
          </Fragment>
        ))}
      </Group>
    </Stack>
  );
}
/** A made-up username, so the avatar has a profile to link to. */
/** Zones for ZoneTime's demo. */
const ZONE_TIME_TOKYO: TimeZone = {
  name: "Japan Time",
  offset: "GMT+09:00",
  offsetMinutes: 540,
  iana: "Asia/Tokyo",
};
const ZONE_TIME_BERLIN: TimeZone = {
  name: "Central European Time",
  offset: "GMT+01:00",
  offsetMinutes: 60,
  iana: "Europe/Berlin",
};

/** The reader's own zone, whose badge says Your time. */
function ViewerZoneTime() {
  const zone = parseWorkdayTimeZone(useTimeClock().timeZone);
  return zone && <ZoneTime timeZone={zone} />;
}

const LINKED = { ...NAMEY, username: "namey" };
/** The byline demo's author, with a made-up username for a profile to link to. */
const BYLINE_AUTHOR = { ...NAMEY, username: "namey" };
/** A fixed time for the byline demo, so it reads the same on every visit. */
const COMMENTED_AT = Date.parse("2026-12-01T17:30:00Z");

/** A comment as the wall, tickets, and the wiki draw it, by a made-up author. */
function BylineDemo() {
  const target = usePermalinkTarget(permalinkId("comment", "ui-demo"));
  return (
    <Group gap="sm" wrap="nowrap" align="flex-start" maw={420} {...target}>
      <PersonAvatar person={BYLINE_AUTHOR} size={28} presence={false} />
      <Stack gap={2} miw={0}>
        <Byline
          person={BYLINE_AUTHOR}
          at={COMMENTED_AT}
          target={target.id}
          verb="Commented"
          edited
        />
        <Text size="sm">Looks good to me. Shipping it after lunch.</Text>
      </Stack>
    </Group>
  );
}

/** Fictional activity lines with fixed times, so the demo reads the same on every visit. */
const DEMO_EVENTS: Array<ActivityEvent> = [
  {
    id: "demo-1",
    source: "merged",
    person: PREVIEW_PEOPLE.sitamet.name,
    sentence: `${LINE_ACTOR} merged ${LINE_TARGET}`,
    own: `Merged ${LINE_TARGET}`,
    target: "edge-router!412",
    at: COMMENTED_AT,
  },
  {
    id: "demo-2",
    source: "wiki",
    person: PREVIEW_PEOPLE.caseycorp.name,
    sentence: `${LINE_ACTOR} edited ${LINE_TARGET}`,
    own: `Edited ${LINE_TARGET}`,
    target: "Rollout checklist",
    at: COMMENTED_AT - 3 * 60 * 60 * 1000,
  },
  {
    id: "demo-3",
    source: "jira",
    person: PREVIEW_PEOPLE["sample-blue"].name,
    sentence: `${LINE_ACTOR} opened ${LINE_TARGET}`,
    own: `Opened ${LINE_TARGET}`,
    target: "EDGE-1287",
    at: COMMENTED_AT - 24 * 60 * 60 * 1000,
  },
];

/**
 * A fictional person's name, from their row's data: a ref carries only the view it was made
 * with, and the row's data carries the name's view spread into it.
 */
function DemoPersonName({
  who,
  size,
  short,
}: {
  who: PreviewPersonKey;
  size?: "xs" | "sm";
  short?: boolean;
}) {
  const person = useView(PersonRowView, demoPerson(who));
  return <PersonName person={person} size={size} short={short ?? false} />;
}

/** A fictional person's name with their team, from data carrying both of its views. */
function DemoPersonWithTeam({ who, size }: { who: PreviewPersonKey; size?: "xs" | "sm" }) {
  const person = useView(DemoNameView, demoNamed(who));
  return <PersonName person={person} size={size} team />;
}

/** Every size a name can be set at. */
const MANTINE_SIZES = ["xs", "sm", "md", "lg", "xl"] as const;

/** The fictional people's fate client, for demos of components that read fate records. */
function DemoFate({ children }: { children: ReactNode }) {
  return <FateClient client={demoFate}>{children}</FateClient>;
}

const RECIPIENTS = [
  { name: "Namey McFakerson", status: RecipientStatusType.REJECTED, label: "Rejected" },
  { name: "Fakey McFakeface", status: RecipientStatusType.COMPLETED, label: "Completed" },
  { name: "Example Person", status: RecipientStatusType.OPENED, label: "Opened" },
  { name: "Pretend Colleague", status: RecipientStatusType.WAITING, label: "Waiting" },
  { name: "", status: RecipientStatusType.UNSIGNED, label: "Uncompleted" },
  { name: "Mock Teammate", status: RecipientStatusType.UNSIGNED, label: "Uncompleted" },
  { name: "Stubby McStubface", status: RecipientStatusType.UNSIGNED, label: "Uncompleted" },
].map((recipient, index) => ({
  ...recipient,
  email: `sample${index}@example.com`,
}));

const STACK_RECIPIENTS: ReadonlyArray<StackRecipient> = [
  {
    id: 1,
    name: "Fakey McFakeface",
    email: "fakey@example.com",
    role: "SIGNER",
    signingStatus: "SIGNED",
    readStatus: "OPENED",
    sendStatus: "SENT",
  },
  {
    id: 2,
    name: "Example Person",
    email: "example@example.com",
    role: "SIGNER",
    signingStatus: "NOT_SIGNED",
    readStatus: "OPENED",
    sendStatus: "SENT",
  },
  {
    id: 3,
    name: "Pretend Colleague",
    email: "pretend@example.com",
    role: "SIGNER",
    signingStatus: "NOT_SIGNED",
    readStatus: "NOT_OPENED",
    sendStatus: "SENT",
  },
];

const NAMED_FEW: ReadonlyArray<IdentityPerson> = [
  PREVIEW_PEOPLE.sitamet,
  PREVIEW_PEOPLE.nmcfake,
  PREVIEW_PEOPLE["i-p-s-a"],
].map(({ name }) => ({ id: name, name }));

const INVITED: IdentityPerson = { id: null, name: "someone.with.a.long.address@example.com" };

const FEW_PEOPLE: ReadonlyArray<{
  label: string;
  people: ReadonlyArray<IdentityPerson>;
  team?: string;
  width?: number;
}> = [
  { label: "One", people: NAMED_FEW.slice(0, 1) },
  { label: "Two", people: NAMED_FEW.slice(0, 2) },
  { label: "Three or more", people: NAMED_FEW },
  { label: "A team", people: [], team: "Traffic Flow" },
  { label: "A team, with someone", people: NAMED_FEW.slice(0, 1), team: "Traffic Flow" },
  { label: "A team, with people", people: NAMED_FEW, team: "Traffic Flow" },
  { label: "Words too long for their place", people: [INVITED, ...NAMED_FEW], width: 240 },
];

export function PeopleAndTeams() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="People and teams"
        description="How people and teams are drawn everywhere Graffiti shows them."
        entries={[
          "EmailChangeDialog",
          "PersonAvatar",
          "FewPeople",
          "AccountAvatar",
          "RecipientAvatar",
          "RecipientStack",
          "AgentFace",
          "AgentName",
          "AgentLogo",
          "AgentMention",
          "AgentLine",
          "AgentPresence",
          "AgentCardBody",
          "Byline",
          "TeamMark",
          "ChatButton",
          "Person row",
          "Person grid",
          "Team row",
          "Reporting line",
          "Person facts",
          "ZoneTime",
          "Activity rows",
          "Person name",
          "Person mention",
          "Person hover card",
          "Profile actions",
        ]}
      />

      <Entry
        name="EmailChangeDialog"
        from="@graffiti/ui/people/EmailChangeDialog"
        purpose="Request a change of sign-in email or confirm it with a link and a code."
        props={[
          ["currentEmail", "The member’s sign-in address"],
          ["onRequest or onConfirm", "Send a request or confirm the code from the current address"],
        ]}
      >
        <Variant label="Admin request">
          <EmailChangeDialog currentEmail="ada@example.com" onRequest={() => Promise.resolve()} />
        </Variant>
        <Variant label="Member confirmation">
          <EmailChangeDialog
            currentEmail="ada@example.com"
            newEmail="ada.new@example.com"
            onConfirm={() => Promise.resolve()}
          />
        </Variant>
      </Entry>
      <Entry
        name="PersonAvatar"
        from="@graffiti/ui/people/PersonAvatar"
        imports={`import { PersonAvatar } from "../../app/client/identity/PersonAvatar.tsx"`}
        purpose="A person’s photo, falling back to initials: AccountAvatar with their presence, emoji, and a link to their profile. Graffiti’s takes a fate ref or plain data and draws @graffiti/ui/people’s PersonAvatar, which Bastion draws from its own people; IdentityProvider says where each app’s links and cards lead."
        props={[
          ["person", "a fate ref, or name, email, and hasPhoto; null for someone unknown"],
          ["size", "20, 28, 40, or 64"],
          ["presence", "their dot: a fifth of the avatar, never under 6px"],
          ["emoji", "their profile emoji, from 20px"],
          ["linked", "on unless inside a shared link; false inside a link or button of your own"],
        ]}
        insteadOf="Mantine’s Avatar with a person’s initials worked out by hand"
      >
        <Variant label="Initials, with no photo">
          <Group gap="md">
            {SIZES.map((size) => (
              <PersonAvatar key={size} person={NAMEY} size={size} presence={false} />
            ))}
          </Group>
        </Variant>
        <Variant label="With a profile emoji">
          <Group gap="md">
            {SIZES.map((size) => (
              <PersonAvatar
                key={size}
                person={{ ...FAKEY, emoji: { emoji: "🌮", clearsAt: null } }}
                size={size}
                presence={false}
              />
            ))}
          </Group>
        </Variant>
        <Variant label="Online, with the dot every avatar draws for its size">
          <Group gap="md">
            {SIZES.map((size) => (
              <StatusDotOn key={size} color="teal" avatar={size}>
                <PersonAvatar person={NAMEY} size={size} presence={false} />
              </StatusDotOn>
            ))}
          </Group>
        </Variant>
        <Variant label="Linked to their profile, and a plain photo inside a row that’s already a link">
          <Stack gap="sm" maw={360}>
            <PersonAvatar person={LINKED} size={28} presence={false} />
            <RowList>
              <ListRow
                href="/ui/people"
                mark={<PersonAvatar person={LINKED} size={28} presence={false} />}
                title={LINKED.name}
                summary="The row links, so the photo doesn’t"
              />
            </RowList>
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="AccountAvatar"
        from="@graffiti/ui/AccountAvatar"
        imports={`import { AccountAvatar } from "@graffiti/ui/AccountAvatar"`}
        purpose="An account’s photo, falling back to its initials, in a color picked from the name, or an icon, at the theme’s sizes and corner. PersonAvatar and TeamMark build on it; use it directly for accounts known only by name, like a commit’s author or a bot. Lint refuses Mantine’s Avatar everywhere else."
        props={[
          ["name", "whose it is, for the initials"],
          ["src", "their photo"],
          ["icon", "drawn instead of the initials, like a robot for a bot"],
          ["size", "20, 28, 40, or 64"],
          ["here", "someone on the same thing as you: { color, idle }, their color as its stroke"],
        ]}
        insteadOf="Mantine’s Avatar"
      >
        <Variant label="Not known yet, inside a Placeholder">
          <Placeholder>
            <Group gap="md">
              {SIZES.map((size) => (
                <AccountAvatar key={size} name={undefined} size={size} />
              ))}
            </Group>
          </Placeholder>
        </Variant>
        <Variant label="Initials, and a bot">
          <Group gap="md">
            {SIZES.map((size) => (
              <AccountAvatar key={size} name="example-login" size={size} />
            ))}
            {SIZES.map((size) => (
              <AccountAvatar
                key={`bot${size}`}
                name="Example bot"
                size={size}
                icon={<RobotIcon size={size * 0.6} weight="bold" />}
              />
            ))}
          </Group>
        </Variant>
        <Variant label="A color from the name">
          <Group gap="md">
            {NAME_COLOR_PEOPLE.map((name) => (
              <AccountAvatar key={name} name={name} size={40} aria-label={name} />
            ))}
          </Group>
        </Variant>
        <Variant label="Here, in their color, then idle">
          <Group gap="md">
            {SIZES.map((size) => (
              <AccountAvatar
                key={size}
                name="Namey McFakerson"
                size={size}
                here={{ color: "teal" }}
              />
            ))}
            {SIZES.map((size) => (
              <AccountAvatar
                key={`idle${size}`}
                name="Fakey McFakeface"
                size={size}
                here={{ color: "orange", idle: true }}
              />
            ))}
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="RecipientAvatar"
        from="@graffiti/ui/people/RecipientAvatar"
        purpose="Someone a document was sent to: an AccountAvatar tinted by how far they’ve got with it, with a check in the corner once they’ve signed. Several go in an OverlapStack, anyone who rejected it first, inside a button whose popover lists everyone under their status, since the tint alone doesn’t say it. Someone in CC never signs, so getRecipientAvatarStatus keeps theirs plain."
        props={[
          ["recipient", "their name and email; the email gives the initials when there’s no name"],
          ["status", "a RecipientStatusType, from getRecipientAvatarStatus"],
          ["size", "its width in pixels, 24 by default"],
        ]}
        insteadOf="an avatar tinted by hand, or recipients side by side in a table cell"
      >
        <Variant label="Each status">
          <Group gap="lg">
            {RECIPIENTS.slice(0, 5).map((recipient) => (
              <Group key={recipient.email} gap={6}>
                <RecipientAvatar recipient={recipient} status={recipient.status} />
                <Text size="sm">{recipient.label}</Text>
              </Group>
            ))}
          </Group>
        </Variant>
        <Variant label="Stacked, as in the documents list: one, two, three, five and seven">
          <Group gap="xl">
            {[1, 2, 3, 5, 7].map((count) => (
              <OverlapStack
                key={count}
                size={24}
                items={RECIPIENTS.slice(0, count).map((recipient) => ({
                  key: recipient.email,
                  name: recipient.name || recipient.email,
                  mark: <RecipientAvatar recipient={recipient} status={recipient.status} />,
                }))}
              />
            ))}
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="RecipientStack"
        from="@graffiti/ui/people/RecipientStack"
        purpose="Everyone a document was sent to, as overlapping RecipientAvatars that open a list of them under how far they’ve got."
        props={[
          ["recipients", "who it was sent to, with how far each has got"],
          ["getSigningLink", "someone’s signing link, which their row in the list copies"],
        ]}
        insteadOf="a stack of avatars with a popover of its own"
      >
        <Variant label="While it’s out for signing">
          <RecipientStack
            recipients={STACK_RECIPIENTS}
            getSigningLink={({ id }) => `https://example.com/sign/${id}`}
          />
        </Variant>
      </Entry>

      <Entry
        name="AvatarBadge"
        from="@graffiti/ui/AvatarBadge"
        imports={`import { AvatarBadge } from "@graffiti/ui/AvatarBadge"`}
        purpose="Something small in an avatar’s lower-right corner: a presence dot (StatusDotOn draws one) or a logo, like the harness an agent runs in. Every corner badge shares one look: inside the avatar’s box, in a notch the badge’s shape cut from the avatar with a mask, so the page shows through the gap on a photo, initials, or a tinted mark alike. A dot is about a fifth of the avatar; a logo, about a third, so it stays legible."
        props={[
          ["avatar", "the avatar’s size in pixels, which sets the badge’s"],
          ["badge", "what sits in the corner: an image or icon fills it"],
          ["kind", "dot: round, about a fifth of the avatar; logo: a squircle, about a third"],
          ["color", "a logo’s color, its brand’s own, in the shade a tool’s icon takes"],
          ["isFlush", "no gap around it, for a badge that reads on the avatar’s own tint"],
          ["hidden", "drops the badge and notch, keeping the avatar mounted"],
        ]}
        insteadOf="a ring or a box painted in the page’s color, which shows on a busy photo and hangs past the avatar’s edge"
      >
        <Variant label="A dot, at every avatar size, on a photo, initials, and a tinted mark">
          <BadgedRows
            on={(size, face) => (
              <StatusDotOn color="teal" avatar={size}>
                {face}
              </StatusDotOn>
            )}
          />
        </Variant>
        <Variant label="A logo, at every avatar size, on a photo, initials, and a tinted mark">
          <BadgedRows
            on={(size, face) => (
              <AvatarBadge avatar={size} kind="logo" color="orange" badge={<ClaudeLogo />}>
                {face}
              </AvatarBadge>
            )}
          />
        </Variant>
      </Entry>

      <Entry
        name="AgentFace"
        from="@graffiti/ui/people/AgentFace"
        imports={`import { AgentFace } from "@graffiti/ui/people/AgentFace"`}
        purpose="An agent’s face: round, where a person’s is a squircle, so the shape says it’s an agent before a picture loads. Its look’s picture, or its logo on its tint. An agent in a role takes the role’s look and passes its model’s as corner; a thread’s header passes the harness’s logo as badge. The app passes looks in from its own catalog (AgentLook), since Graffiti knows no models. An unknown model (UNKNOWN_AGENT) is a gray robot. Put AgentName beside it with the same look."
        props={[
          ["look", "the logo or letter, color, picture, and name, which AgentName takes too"],
          ["corner", "the model under a role, on its corner from 28 up"],
          ["badge", "any other mark on its corner from 28 up, like the harness’s logo"],
          ["size", "16 in rows, 20 to 36 in bylines, 24 and 28 in presence, 40 in cards"],
        ]}
        insteadOf="an agent drawn as a squircle mark, the same shape as a person’s face"
      >
        <Variant label="At each size: a model, a letter, an unknown model">
          <Stack gap="sm">
            {[CLAUDE, GLM, UNKNOWN_AGENT].map((look) => (
              <Group key={look.label ?? "unknown"} gap="lg" align="center">
                {AGENT_SIZES.map((size) => (
                  <AgentFace key={size} look={look} size={size} />
                ))}
              </Group>
            ))}
          </Stack>
        </Variant>
        <Variant label="A role, by icon or picture, with its model on the corner">
          <Group gap="lg" align="center">
            {AGENT_SIZES.map((size) => (
              <AgentFace key={size} look={REVIEWER} corner={CLAUDE} size={size} />
            ))}
            {AGENT_SIZES.map((size) => (
              <AgentFace key={`p${size}`} look={CAPTAIN} corner={GEMINI} size={size} />
            ))}
          </Group>
        </Variant>
        <Variant label="Beside a person of the same size">
          <Stack gap="xs">
            {([16, 28] as const).map((size) => (
              <Group key={size} gap="xl">
                <Group gap={8} wrap="nowrap">
                  <AccountAvatar name="Namey McFakerson" color="initials" size={size} />
                  <Text size="sm" fw={650}>
                    Namey
                  </Text>
                </Group>
                <Group gap={8} wrap="nowrap">
                  <AgentFace look={CLAUDE} size={size} />
                  <AgentName name="Opus 5.5" />
                </Group>
              </Group>
            ))}
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="AgentName"
        from="@graffiti/ui/people/AgentName"
        imports={`import { AgentName } from "@graffiti/ui/people/AgentName"`}
        purpose="An agent’s name, its role’s or its model’s, where a person’s name would be, at weight 650, on one line, in the color of the face beside it. An unknown model’s name is in the default text color. People’s names are never tinted, so a colored name is always an agent’s."
        props={[
          ["name", "its role’s name, or its model’s"],
          ["look", "the look its AgentFace draws, whose color it takes"],
        ]}
        insteadOf="an agent’s name in the same style as a person’s"
      >
        <Variant label="Beside a person’s name, each in its face’s color">
          <Stack gap="sm">
            <Group gap={8} wrap="nowrap">
              <AccountAvatar name="Namey McFakerson" color="initials" size={20} />
              <Text size="sm" fw={650}>
                Namey
              </Text>
            </Group>
            {AGENTS.map(({ name, look }) => (
              <Group key={name} gap={8} wrap="nowrap">
                <AgentFace look={look} size={20} />
                <AgentName name={name} />
              </Group>
            ))}
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="AgentLogo"
        from="@graffiti/ui/people/AgentLogo"
        imports={`import { AgentLogo } from "@graffiti/ui/people/AgentLogo"`}
        purpose="A model’s logo alone, in its color, where a model is named rather than an agent: a picker, a route, a card’s facts. An agent is an AgentFace."
        props={[
          ["look", "the model’s logo or letter and color"],
          ["size", "in pixels, usually 12 or 16"],
        ]}
        insteadOf="a face where only the model is meant"
      >
        <Variant label="In a picker’s line">
          <Group gap={6} wrap="nowrap">
            <AgentLogo look={CLAUDE} size={12} />
            <Text size="xs" fw={600}>
              Opus 5.5
            </Text>
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="AgentMention"
        from="@graffiti/ui/people/AgentMention"
        imports={`import { AgentMention } from "@graffiti/ui/people/AgentMention"`}
        purpose="An agent named with @ in a message or the composer: its logo or picture, then @ and its name, on its own tint, and nothing else. People’s mentions stay blue, so a tinted mention is always an agent’s."
        props={[
          ["name", "its role’s name, or its model’s"],
          ["look", "the look its AgentFace draws"],
        ]}
        insteadOf="an agent’s setup chip, or a person’s blue mention, in a message"
      >
        <Variant label="In a message, beside a person’s mention">
          <Text size="sm" maw={520}>
            <AgentMention name="Opus 5.5" look={CLAUDE} />{" "}
            <AgentMention name="Captain" look={CAPTAIN} /> is the release ready? Ask{" "}
            <PlainPersonMention person={{ id: null, name: "Namey McFakerson" }} /> for the fixture.
          </Text>
        </Variant>
        <Variant label="Every kind of look">
          <Group gap="xs">
            {[...AGENTS, { name: "Security reviewer", look: REVIEWER }].map(({ name, look }) => (
              <Text key={name} size="sm">
                <AgentMention name={name} look={look} />
              </Text>
            ))}
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="AgentLine"
        from="@graffiti/ui/people/AgentLine"
        imports={`import { AgentLine } from "@graffiti/ui/people/AgentLine"
import { AgentOwner } from "@graffiti/ui/people/AgentOwner"`}
        purpose="An agent on a row’s second line: its face and name, then whose it is where owners mix (AgentOwner: “for”, the person’s face and first name, then where it runs). The row puts its state first and its time at its end; the harness and effort are left to the header and the card."
        props={[
          ["name, look", "the agent, as AgentFace and AgentName take it"],
          ["owner", "an AgentOwner, where owners mix; left out where every agent is the reader’s"],
          ["card", "an AgentCardBody, which its face and name open"],
        ]}
        insteadOf="the harness’s logo, the model’s, the name, and the effort’s pie in a washed chip"
      >
        <Variant label="Yours, a teammate’s, and a teammate’s on a shared host">
          <Stack gap="xs">
            <AgentLine name="Opus 5.5" look={CLAUDE} />
            <AgentLine
              name="Gemini 4 Argon"
              look={GEMINI}
              owner={<AgentOwner person={{ id: null, name: "Namey McFakerson" }} />}
            />
            <AgentLine
              name="Security reviewer"
              look={REVIEWER}
              owner={
                <AgentOwner
                  person={{ id: null, name: "Fakey McFakeface" }}
                  after={<HardDrivesIcon size={12} aria-label="Shared host" />}
                />
              }
            />
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="AgentPresence"
        from="@graffiti/ui/people/AgentPresence"
        imports={`import { AgentPresence } from "@graffiti/ui/people/AgentPresence"`}
        purpose="An agent at work where people gather, after the people in a presence stack: its face with a dot for its state, working or waiting on someone, and on hover its name, whose it is, and what it’s doing."
        props={[
          ["look", "the look its AgentFace draws"],
          ["label", "its name, whose it is, and what it’s doing"],
          ["waiting", "waiting on someone: an amber dot instead of a pulsing green one"],
        ]}
        insteadOf="agents left out of who’s here, or drawn like people"
      >
        <Variant label="After the people here">
          <Group gap={6}>
            <AccountAvatar name="Namey McFakerson" color="initials" size={28} />
            <AccountAvatar name="Fakey McFakeface" color="initials" size={28} />
            <AgentPresence look={CLAUDE} label="Opus 5.5 for Namey: running the tests" />
            <AgentPresence
              look={REVIEWER}
              label="Security reviewer for Fakey: waiting on you"
              waiting
            />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="AgentCardBody"
        from="@graffiti/ui/people/AgentCardBody"
        imports={`import { AgentCardBody } from "@graffiti/ui/people/AgentCardBody"`}
        purpose="Everything an agent’s shapes leave out, as its hover card shows it: its face and name over what it’s working on, then its facts, one per line. The app draws each fact’s value."
        props={[
          ["name, look, corner", "the agent, as AgentFace takes it"],
          ["subtitle", "what it’s working on"],
          ["facts", "its model and effort, harness, owner, where it runs, what it’s doing"],
        ]}
        insteadOf="a mention or row that spells out the harness and effort"
      >
        <Variant label="On hover">
          <Paper withBorder shadow="md" radius="lg" p="var(--graffiti-card-padding)" maw={340}>
            <AgentCardBody
              name="Gemini 4 Argon"
              look={GEMINI}
              subtitle="Move the module graph to the new bundler"
              facts={[
                {
                  label: "Model",
                  value: (
                    <>
                      <AgentLogo look={GEMINI} size={12} />
                      <Text span size="xs">
                        Gemini 4 Argon
                      </Text>
                    </>
                  ),
                },
                {
                  label: "Owner",
                  value: (
                    <Text span size="xs">
                      Namey McFakerson
                    </Text>
                  ),
                },
                {
                  label: "Doing",
                  value: (
                    <Text span size="xs" c="dimmed">
                      Running a command
                    </Text>
                  ),
                },
              ]}
            />
          </Paper>
        </Variant>
      </Entry>

      <Entry
        name="Byline"
        from="apps/design/src/app/client/identity/Byline.tsx"
        imports={`import { Byline } from "../../app/client/identity/Byline.tsx"
import { permalinkId, usePermalinkTarget } from "@graffiti/ui/permalink"`}
        purpose="Who wrote a comment or post and when: their full name, linking to their profile, then the time, linking to the item itself. Everyone is named in full, the viewer too, never “You”. The item takes its id and highlight from usePermalinkTarget, so a notification or a copied link opens on it."
        props={[
          ["person", "a fate ref or plain data; null says Someone"],
          ["at", "when it was written"],
          ["target", 'the item’s id, from permalinkId("comment" | "post" | "reply", id)'],
          ["verb", "said first in the time’s tooltip: Posted, Commented"],
          ["edited", "adds Edited after the time"],
          ["children", "anything after, like a Hidden badge"],
        ]}
        insteadOf="a name and a RelativeTime laid out by hand, or “You” for the viewer"
      >
        <Variant label="A comment. Click its time to link to it and see the highlight">
          <BylineDemo />
        </Variant>
      </Entry>

      <Entry
        name="TeamMark"
        from="@graffiti/ui/people/TeamMark"
        imports={`import { TeamMark } from "../../app/client/identity/TeamMark.tsx"`}
        purpose="A team’s uploaded icon, or its initials on a muted tint picked from its name. It stands alone: a team’s lead is a PersonName beside it, as TeamRow draws them, never a photo on its corner."
        props={[
          ["team", "name and slug"],
          ["size", "28 by default; 28, 30, and 36 on team tiles"],
        ]}
      >
        <Variant label="Initials on a tint">
          <Group gap="md">
            {["Example Team", "Pretend Platform", "Mock Reliability"].map((name, index) => (
              <TeamMark key={name} team={{ name, slug: null }} size={SIZES[index + 1]} />
            ))}
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="ChatButton"
        from="apps/design/src/app/client/identity/ChatButton.tsx"
        imports={`import { ChatButton } from "../../app/client/identity/ChatButton.tsx"`}
        purpose="Message someone in Google Chat, as a profile’s first action. PersonChatButton gives it the direct message you have with them, or shows it as unavailable, with Google Chat’s reason as its tip, and draws it pending while that loads."
        props={[
          [
            "href, name",
            "the direct message it opens (googleChatDmUrl), or null when there’s none, and whom it messages; takes Button’s props too",
          ],
          ["pending", "disabled at the same size while the direct message loads"],
        ]}
      >
        <Variant label="Opens the direct message">
          <ChatButton href={googleChatDmUrl("spaces/AAAAbHbK_oI")} name="Namey McFakerson" />
        </Variant>
        <Variant label="Unavailable">
          <ChatButton href={null} name="Namey McFakerson" />
        </Variant>
        <Variant label="Loading">
          <ChatButton href={null} pending name="Namey McFakerson" />
        </Variant>
      </Entry>

      <Entry
        name="PeopleDirectory"
        from="packages/ui/src/people/PeopleDirectory.tsx"
        imports={`import { PeopleDirectory } from "@graffiti/ui/people/PeopleDirectory"`}
        purpose="Everyone in an estate: the viewer, the estate with who’s been active this week, then a grid of faces for each group, with the last thing each did. A face opens the person’s page. A group with nobody else in it is left out."
        props={[
          ["estate", "its name and picture"],
          ["groups", "each group’s title and people, in the order they show"],
          ["lastEvent", "a person’s latest event with its icon and color, or null for nothing yet"],
        ]}
      >
        <Variant label="One group">
          <PeopleDirectory
            estate={{ id: "1", name: "Example Gardens" }}
            groups={[
              {
                title: "Managing agents",
                people: [
                  {
                    id: "1",
                    name: "Namey McFakerson",
                    href: "/tools/people/person",
                    role: "Agent, admin",
                    isViewer: true,
                    lastEvent: {
                      icon: SignatureIcon,
                      color: "violet",
                      title: "Example contract",
                      sentence: "{actor} signed {target}",
                      at: Date.parse("2026-12-01T09:00:00+08:00"),
                    },
                  },
                  {
                    id: "2",
                    name: "Testy Placeholder",
                    href: "/tools/people/person",
                    role: "Agent",
                    isViewer: false,
                    lastEvent: null,
                  },
                ],
              },
            ]}
          />
        </Variant>
      </Entry>

      <Entry
        name="Person row"
        from="apps/design/src/app/client/identity/PersonRow.tsx"
        purpose="A person in a list: avatar, name, and title as one link to their profile, opening their hover card. Given undefined inside a Placeholder, it draws its placeholder at the same size."
        props={[
          ["person", "a fate ref carrying PersonRowView, or undefined while it loads"],
          ["avatarSize", "28 in lists, 36 in grids"],
          ["caption", "the second line, instead of their title"],
        ]}
      >
        <Variant label="Loaded">
          <DemoFate>
            <PersonRow person={demoPerson("sitamet")} avatarSize={36} />
          </DemoFate>
        </Variant>
        <Variant label="Loading, inside a Placeholder">
          <Placeholder>
            <PersonRow person={undefined} avatarSize={36} />
          </Placeholder>
        </Variant>
      </Entry>

      <Entry
        name="Person grid"
        from="apps/design/src/app/client/identity/PersonGrid.tsx"
        purpose="People in columns, like Direct reports and a team’s members, with a count of any it leaves out."
        props={[
          ["people", "fate refs, or undefined while they load"],
          ["placeholder", "how many it usually shows, drawn while loading"],
          ["detail", "an optional third line per person"],
          ["hiddenCount", "how many more there are than it shows"],
        ]}
        wide
      >
        <Variant label="Loaded">
          <DemoFate>
            <PersonGrid
              people={[demoPerson("sitamet"), demoPerson("sample-blue"), demoPerson("nmcfake")]}
              detail={(person) => personWhereabouts(person, { withTime: false })}
            />
          </DemoFate>
        </Variant>
        <Variant label="Loading, inside a Placeholder">
          <Placeholder>
            <PersonGrid people={undefined} placeholder={3} />
          </Placeholder>
        </Variant>
      </Entry>

      <Entry
        name="Team row"
        from="apps/design/src/app/client/identity/TeamRow.tsx"
        purpose="A team wherever teams are listed: its mark, its name, and its lead under it with their avatar beside their name, never on the mark. The row links to the team, and the lead’s name links to them."
        props={[
          ["team", "a fate ref carrying TeamRowView, or undefined while it loads"],
          ["caption", "said after the lead’s name, or instead of it for a team with no lead"],
          ["shownPeople", "usernames already shown beside it, so the lead isn’t repeated"],
        ]}
      >
        <Variant label="Loaded">
          <DemoFate>
            <TeamRow team={demoTeam()} />
          </DemoFate>
        </Variant>
        <Variant label="Loading, inside a Placeholder">
          <Placeholder>
            <TeamRow team={undefined} />
          </Placeholder>
        </Variant>
      </Entry>

      <Entry
        name="Person place"
        from="@graffiti/ui/people/PersonPlace"
        purpose="Where someone is and their local time, two lines on one icon column, on a hover card. A profile’s facts have each line alone, PersonPlaceLine and PersonTimeLine. The place leads, with a quieter Remote after it for someone who works remotely, and the time is a ZoneTime ended by how far ahead or behind you they are, with their zone’s name in its tip."
        props={[
          ["location", "Workday’s location, or undefined while it loads"],
          ["timeZone", "their TimeZone, or undefined while it loads"],
          ["onCompareTime", "makes the time a button, such as one opening a time converter"],
        ]}
      >
        <Variant label="Remote, in another time zone">
          <PersonPlace
            location="Remote - Japan"
            timeZone={{
              name: "Japan Time",
              offset: "GMT+09:00",
              offsetMinutes: 540,
              iana: "Asia/Tokyo",
            }}
          />
        </Variant>
        <Variant label="In an office">
          <PersonPlace
            location="Austin - 405 Comal"
            timeZone={{
              name: "Central Time",
              offset: "GMT-06:00",
              offsetMinutes: -360,
              iana: "America/Chicago",
            }}
          />
        </Variant>
        <Variant label="Loading, inside a Placeholder">
          <Placeholder>
            <PersonPlace location={undefined} timeZone={undefined} />
          </Placeholder>
        </Variant>
      </Entry>

      <Entry
        name="ZoneTime"
        from="@graffiti/ui/people/ZoneTime"
        purpose="The time in someone’s zone, ended by a badge saying how far ahead or behind you it is, so the two stay on one line at any width. The zone’s name and offset are in the time’s tip, since whatever draws it already says where."
        props={[
          ["timeZone", "the TimeZone to tell the time in"],
          ["at", "a moment other than now, such as one picked on a timeline"],
          ["size", "sm takes the line’s size; lg is a time zone row’s clock"],
          ["compare", "false drops the badge, where comparing with you says nothing"],
          ["onCompare", "makes the time a button, such as one opening a time converter"],
        ]}
        insteadOf="writing “6h ahead” as text after a time"
      >
        <Variant label="On a person’s line">
          <Text size="sm" c="dimmed">
            <ZoneTime timeZone={ZONE_TIME_TOKYO} />
          </Text>
        </Variant>
        <Variant label="A time zone row’s clock">
          <ZoneTime timeZone={ZONE_TIME_BERLIN} size="lg" />
        </Variant>
        <Variant label="On your own clock, and without the badge">
          <Group gap="lg">
            <ViewerZoneTime />
            <ZoneTime timeZone={ZONE_TIME_BERLIN} compare={false} />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="Activity rows"
        from="apps/design/src/app/client/home/ActivityRows.tsx"
        purpose="What people did, one line each: who, what they did, the thing they did it to, and when."
        props={[
          ["events", "the lines, or undefined while they load"],
          ["placeholder", "how many lines it usually shows, drawn while loading"],
          ["own", "on a person’s own feed, leaves out their photo"],
        ]}
        wide
      >
        <Variant label="Loaded">
          <Paper withBorder radius="lg" p="xs">
            <ActivityRows events={DEMO_EVENTS} reactions={false} />
          </Paper>
        </Variant>
        <Variant label="Loading, inside a Placeholder">
          <Paper withBorder radius="lg" p="xs">
            <Placeholder>
              <ActivityRows events={undefined} placeholder={3} />
            </Placeholder>
          </Paper>
        </Variant>
      </Entry>
      <Entry
        name="Person name"
        from="@graffiti/ui/people/PersonName"
        purpose="Every person an app names: their avatar sized to the text, then their name, linking to their profile with their hover card. Fits inline in text, even inside a paragraph. Graffiti’s reads a fate ref; another app passes @graffiti/ui/people’s PersonName its own IdentityPerson, whose handle the link’s URL uses, separate from the ID its records know them by."
        props={[
          [
            "person",
            "a fate ref carrying PersonView, or plain data for people who aren’t records; a username alone gets their photo",
          ],
          [
            "avatar",
            "on by default: 16px in an xs line, 18px in an sm one or inherited text, 20px at md; off only beside a larger photo of the same person, like a row, a post, or an activity line",
          ],
          [
            "team",
            "adds their team’s mark and name, dimmed; needs a ref that also carries PersonTeamView",
          ],
          ["hoverCard", "off inside something that already opens their card, like a row"],
          [
            "short",
            "their first name beside a 20px avatar, with their full name in their hover card, for a strip of people like who’s viewing",
          ],
          ["presence", "their presence dot while they’re online or away, read live"],
        ]}
      >
        <Variant label="In a sentence, naming each person in turn with the comma against the name">
          <DemoFate>
            <Text size="sm">
              Approved by <DemoPersonName who="caseycorp" />, <DemoPersonName who="sample-blue" />,
              and <DemoPersonName who="leelorem" /> yesterday.
            </Text>
          </DemoFate>
        </Variant>
        <Variant label="With no room, on one line and cut short">
          <DemoFate>
            <Box maw={110}>
              <DemoPersonName who="thealexample" size="sm" />
            </Box>
          </DemoFate>
        </Variant>
        <Variant label="On the words’ baseline at each size, even when an emoji makes the line taller">
          <DemoFate>
            <Stack gap="xs">
              <Text size="xs">
                <DemoPersonName who="caseycorp" size="xs" /> replied to your feedback 🎉
              </Text>
              <Text size="sm">
                <DemoPersonName who="thealexample" size="sm" /> asked to join the team 👋
              </Text>
              <Text size="md">
                Reviewed by <DemoPersonName who="leelorem" /> this morning ✅
              </Text>
            </Stack>
          </DemoFate>
        </Variant>
        <Variant label="With their team, as a story’s single author">
          <DemoFate>
            <Text size="sm" component="div">
              <DemoPersonWithTeam who="sitamet" />
            </Text>
          </DemoFate>
        </Variant>
        <Variant label="In a row that’s already a link: the card still opens, but the name isn’t a second link">
          <DemoFate>
            <RowList>
              <ListRow
                href="/ui/people"
                title="Retry token writes when the vault is draining"
                summary={
                  <RowSummary
                    id="PAY-2381"
                    who={<DemoPersonName who="thealexample" size="xs" />}
                    text="In Progress"
                  />
                }
              />
            </RowList>
          </DemoFate>
        </Variant>
        <Variant label="Someone without a profile: neutral initials, no link or card">
          <Text size="xs" c="dimmed">
            <PersonName
              before="By"
              person={{ name: "Jordan Lee", email: null, hasPhoto: false }}
              size="xs"
            />
          </Text>
        </Variant>
        <Variant label="At every size, on the tightest line: the name stays level with the photo">
          <Stack gap="xs" style={{ lineHeight: 1 }}>
            {MANTINE_SIZES.map((size) => (
              <Text key={size} size={size} lh={1} component="div">
                <SharedPersonName
                  person={{ id: "namey", name: "Namey McFakerson" }}
                  team={{ id: "gizmos", name: "Gizmos" }}
                  size={size}
                  lh={1}
                />
              </Text>
            ))}
          </Stack>
        </Variant>
        <Variant label="Short, in a strip of who’s viewing">
          <DemoFate>
            <Group gap={10}>
              <DemoPersonName who="caseycorp" short />
              <DemoPersonName who="sample-blue" short />
              <DemoPersonName who="leelorem" short />
            </Group>
          </DemoFate>
        </Variant>
        <Variant label="From an app’s own people, with @graffiti/ui/people/react.ts’s PersonName: linked where the app has pages, plain where it has none">
          <Stack gap="xs">
            <Text size="sm">
              Reviewed by{" "}
              <SharedPersonName
                person={{
                  id: "namey",
                  handle: "namey",
                  name: "Namey McFakerson",
                  color: defaultProfileColor("namey"),
                }}
              />
            </Text>
            <IdentityProvider app={{}}>
              <Text size="sm">
                Reviewed by{" "}
                <SharedPersonName
                  person={{
                    id: "namey",
                    handle: "namey",
                    name: "Namey McFakerson",
                    color: defaultProfileColor("namey"),
                  }}
                />
              </Text>
            </IdentityProvider>
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="PersonShortName"
        from="@graffiti/ui/PersonShortName"
        imports={`import { PersonShortName } from "@graffiti/ui/PersonShortName"`}
        purpose="Someone’s face and first name, with their full name in a tip, for apps without Graffiti’s PersonName. Graffiti draws it with PersonName’s short."
        props={[
          ["name, src", "their full name and photo; initials without a photo"],
          ["avatar", "their face, 20px, instead of the default, for an app whose avatars add more"],
          ["presence", "active (teal dot), away (amber dot, dimmed name), or offline (no dot)"],
          ["idle", "dims the name for someone here but idle, whose face shows it with here"],
          ["tip", "the tip on hover; their full name and presence by default, null for none"],
        ]}
      >
        <Variant label="Who’s viewing a thread">
          <Group gap={10}>
            <PersonShortName name={PREVIEW_PEOPLE.sitamet.name} presence="active" />
            <PersonShortName name={PREVIEW_PEOPLE.nmcfake.name} presence="idle" />
            <PersonShortName name={PREVIEW_PEOPLE["i-p-s-a"].name} />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="FewPeople"
        from="@graffiti/ui/people/FewPeople"
        purpose="Who, by face and name, where a bare count would say only how many, such as who something is shared with. Each name links with its card, and “2 others” lists everyone. A name is never cut: where the words don’t fit, and on a phone, the marks show alone and list everyone. fewPeopleText (@graffiti/ui/people/fewPeopleText.ts) says the same in words, for a button or a tip."
        props={[
          ["people", "whoever matters most first; an invited person’s name is their email"],
          ["group", "a team or a project named before them, with its mark"],
          ["size", "each face, 18px by default"],
        ]}
        insteadOf="“Shared with 1 person”, or a name beside a stack of faces"
      >
        {FEW_PEOPLE.map(({ label, people, team, width }) => (
          <Variant key={label} label={label}>
            <Text size="sm" component="div" maw={width}>
              <FewPeople
                people={people}
                group={
                  team === undefined
                    ? undefined
                    : { name: team, mark: <TeamMark team={{ name: team, slug: null }} size={18} /> }
                }
              />
            </Text>
          </Variant>
        ))}
        <Variant label="On a button">
          <Button size="compact-sm">Share with {fewPeopleText(NAMED_FEW)}</Button>
        </Variant>
      </Entry>

      <Entry
        name="Person mention"
        from="@graffiti/ui/people/PersonMention"
        purpose="An @mention inside text, looked up by username, with the hover card: @ and the name on a blue tint, so it never reads like the author’s name above it. Graffiti’s looks the person up; @graffiti/ui/people’s draws one the app already has."
        props={[["username, name", "who it mentions, and the name to show until they load"]]}
      >
        <Variant label="In a sentence">
          <DemoFate>
            <Text size="sm" component="div">
              Thanks <PersonMention username={demoUsername("sample-blue")} name="Blue Sample" /> for
              the review.
            </Text>
          </DemoFate>
        </Variant>
        <Variant label="Under the message’s author">
          <DemoFate>
            <Stack gap={4}>
              <SharedPersonName
                person={{
                  id: demoUsername("leelorem"),
                  handle: demoUsername("leelorem"),
                  name: "Lee Lorem",
                }}
              />
              <Text size="sm" component="div">
                Don’t tag 7.1 until{" "}
                <PersonMention username={demoUsername("sitamet")} name="Sita Met" /> has reviewed
                the guide.
              </Text>
            </Stack>
          </DemoFate>
        </Variant>
      </Entry>

      <Entry
        name="Person hover card"
        from="@graffiti/ui/people/PersonAvatar"
        purpose="Wraps a link or row so hovering it shows the person’s card (PersonCardOn), from the app’s IdentityProvider. Graffiti’s card shows what fate already has while it loads, so it takes only a username and a name."
        props={[
          ["username, name", "whose card, and the name to show until it loads"],
          ["position", "where it opens, beside its target when below would cover it"],
        ]}
      >
        <Variant label="Behind its trigger: hover the name">
          <DemoFate>
            <PersonHoverCard username={demoUsername("sitamet")} name="Sita Met">
              <Text size="sm" fw={500} span>
                Sita Met
              </Text>
            </PersonHoverCard>
          </DemoFate>
        </Variant>
        <Variant label="The card, open">
          <DemoFate>
            <Paper withBorder shadow="md" radius="md" p="md" maw={360}>
              <PersonCard username={demoUsername("sitamet")} name="Sita Met" />
            </Paper>
          </DemoFate>
        </Variant>
        <Variant label="The card, loading inside a Placeholder">
          <Paper withBorder shadow="md" radius="md" p="md" maw={360}>
            <Placeholder>
              <PersonCard username={demoUsername("sitamet")} name="Sita Met" />
            </Placeholder>
          </Paper>
        </Variant>
      </Entry>

      <Entry
        name="Team members"
        from="@graffiti/ui/people/MembersFact"
        purpose="Who’s on a team, among its page’s facts: a few faces and how many there are, linking to the section that lists them all."
        props={[
          ["people, face", "its members, the lead first, and how to draw one’s face"],
          ["count", "how many there are, when that’s more than people lists"],
          ["href", "the section that lists them all"],
          ["children", "what the app knows about them, quieter"],
        ]}
      >
        <Variant label="A team">
          <MembersFact
            people={TEAM_MEMBERS}
            face={(person, size) => (
              <SharedPersonAvatar person={person} size={size} linked={false} />
            )}
            count={12}
            href="#team-members"
          />
        </Variant>
        <Variant label="With what the app adds">
          <MembersFact
            people={TEAM_MEMBERS}
            face={(person, size) => (
              <SharedPersonAvatar person={person} size={size} linked={false} />
            )}
            count={3}
            href="#team-members"
          >
            2 in Bastion
          </MembersFact>
        </Variant>
      </Entry>

      <Entry
        name="Team place"
        from="@graffiti/ui/people/TeamPlaceLine"
        purpose="Where a team is, under its page’s heading and on its hover card: the place its members share, two countries by name, or how many there are after their flags. Hovering several lists each with how many people are there. teamPlace (@graffiti/shared/people/teamPlace.ts) works it out from members’ locations."
        props={[["place", "from teamPlace, or undefined while it loads"]]}
      >
        <Variant label="One place">
          <TeamPlaceLine place={teamPlace(["Lisbon - Office", "Lisbon - Office"]) ?? undefined} />
        </Variant>
        <Variant label="Two countries">
          <TeamPlaceLine place={teamPlace(["Remote - Japan", "Remote - Germany"]) ?? undefined} />
        </Variant>
        <Variant label="Five countries">
          <TeamPlaceLine place={FIVE_COUNTRIES} />
        </Variant>
        <Variant label="Five countries, on a page’s tint">
          <Box p="sm" bg="var(--mantine-color-red-light)">
            <TeamPlaceLine place={FIVE_COUNTRIES} />
          </Box>
        </Variant>
        <Variant label="Loading, inside a Placeholder">
          <Placeholder>
            <TeamPlaceLine place={undefined} />
          </Placeholder>
        </Variant>
      </Entry>

      <Entry
        name="Profile actions"
        from="apps/design/src/app/tools/people/ProfileActions.tsx"
        purpose="What you can do on a profile, the last thing in its column: Edit profile on your own, and Message on someone else’s, with Edit profile beside it for an admin or their manager. The org chart follows, a button where there’s room and in the menu where there isn’t."
        props={[
          ["person", "a fate ref carrying ProfileEditView"],
          ["username", "whose profile it is"],
          ["self", "whether it’s the viewer’s own"],
          ["onEdit", "opens Edit profile"],
        ]}
      >
        <Variant label="Someone else’s profile">
          <DemoFate>
            <ProfileActions
              person={demoProfile("caseycorp")}
              username={demoUsername("caseycorp")}
              self={false}
              onEdit={() => {}}
            />
          </DemoFate>
        </Variant>
        <Variant label="Someone else’s, as an admin">
          <DemoFate>
            <ProfileActions
              person={demoProfile("i-p-s-a")}
              username={demoUsername("i-p-s-a")}
              self={false}
              onEdit={() => {}}
            />
          </DemoFate>
        </Variant>
        <Variant label="Your own">
          <DemoFate>
            <ProfileActions
              person={demoProfile("nmcfake")}
              username={demoUsername("nmcfake")}
              self
              onEdit={() => {}}
            />
          </DemoFate>
        </Variant>
      </Entry>
    </Stack>
  );
}
