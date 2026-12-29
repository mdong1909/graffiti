import { usePeople } from "@graffiti/client/people/usePeople.ts";
import type { DirectoryPerson, PeopleDirectory } from "@graffiti/shared/people/directory.ts";
import type { MentionCandidateGroup } from "@graffiti/shared/people/mentionCandidates.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { SuggestionMenu } from "@graffiti/ui/markdown/SuggestionMenu";
import { MentionedText } from "@graffiti/ui/people/MentionedText";
import { MentionTextarea } from "@graffiti/ui/people/MentionTextarea";
import { PeoplePicker } from "@graffiti/ui/people/PeoplePicker";
import { PeopleProvider } from "@graffiti/ui/people/PeopleProvider";
import { PersonAvatar } from "@graffiti/ui/people/PersonAvatar";
import { PersonMention } from "@graffiti/ui/people/PersonMention";
import {
  MentionCandidatesProvider,
  useMentionCandidates,
} from "@graffiti/ui/people/useMentionCandidates";
import type { MentionCandidatePerson } from "@graffiti/ui/people/useMentionCandidates";
import { StatusDotOn } from "@graffiti/ui/StatusDot";
import { Box, Stack, Text, TextInput } from "@mantine/core";
import { useState } from "react";

import { PREVIEW_PEOPLE, previewAvatar } from "../../app/client/home/preview/previewPeople.ts";
import type { PreviewPersonKey } from "../../app/client/home/preview/previewPeople.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** Titles from the demo world, as the company directory would give them. */
const TITLES: Record<PreviewPersonKey, string> = {
  sitamet: "Senior Systems Engineer",
  thealexample: "Engineering Manager",
  caseycorp: "Product Manager",
  "sample-blue": "Senior Systems Engineer",
  nmcfake: "Systems Engineer",
  patplaceholder: "Director, Engineering",
  leelorem: "VP, Engineering",
  "i-p-s-a": "Support Engineer",
};

/** Who's online or idle in the made-up room; everyone else is offline and draws no dot. */
const ONLINE = new Map<string, "online" | "idle">([
  ["sitamet@example.com", "online"],
  ["sample-blue@example.com", "online"],
  ["caseycorp@example.com", "idle"],
]);

function directoryPerson(who: PreviewPersonKey, titled: boolean): DirectoryPerson {
  return {
    id: `${who}@example.com`,
    name: PREVIEW_PEOPLE[who].name,
    image: previewAvatar(who),
    title: titled ? TITLES[who] : null,
    location: null,
    timeZone: null,
  };
}

const KEYS: ReadonlyArray<PreviewPersonKey> = [
  "sitamet",
  "sample-blue",
  "caseycorp",
  "thealexample",
  "nmcfake",
  "patplaceholder",
  "leelorem",
  "i-p-s-a",
];

/** A made-up people source over Graffiti's preview people: connected has titles, alone doesn't. */
function demoSource(titled: boolean): Pick<PeopleDirectory, "search" | "people"> {
  const everyone = KEYS.map((who) => directoryPerson(who, titled));
  return {
    search: async (query, { limit }) => {
      const typed = query.toLowerCase();
      return everyone
        .filter((person) => `${person.name} ${person.id}`.toLowerCase().includes(typed))
        .slice(0, limit);
    },
    people: async (ids) => everyone.filter((person) => ids.includes(person.id)),
  };
}

const CONNECTED = demoSource(true);
const ALONE = demoSource(false);

const candidate = (who: PreviewPersonKey) => ({
  id: who,
  name: PREVIEW_PEOPLE[who].name,
  email: `${who}@example.com`,
  photo: previewAvatar(who),
});

/** The groups an app would set: whom you mentioned recently, then a project’s members. */
const MENTION_GROUPS: ReadonlyArray<MentionCandidateGroup<MentionCandidatePerson>> = [
  { label: "Recent", people: [{ person: candidate("nmcfake"), reason: "You mentioned them" }] },
  {
    label: "In this project",
    people: (["caseycorp", "nmcfake", "sample-blue", "i-p-s-a"] as const).map((who) => ({
      person: candidate(who),
      reason: who === "caseycorp" ? "Maintainer" : "Viewer",
    })),
  },
];

function MentionCandidatesDemo() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const candidates = useMentionCandidates(query);
  return (
    <Stack gap="xs" maw={360}>
      <TextInput
        size="xs"
        value={`@${query}`}
        onChange={(event) => setQuery(event.currentTarget.value.replace(/^@/, ""))}
        aria-label="What’s typed"
      />
      <SuggestionMenu
        label="People"
        query={query}
        rows={candidates.map(({ person, group, reason }) => ({
          key: person.id,
          group,
          icon: <PersonAvatar person={person} size={24} linked={false} />,
          title: person.name,
          subtitle: typeof reason === "string" ? reason : undefined,
        }))}
        selected={selected}
        empty="No one matches"
        onSelect={setSelected}
        onPick={setSelected}
      />
    </Stack>
  );
}

function MentionTextareaDemo() {
  const [text, setText] = useState(
    "Can you check the pump, @Casey Example? It’s in #42, after #7.",
  );
  return (
    <Stack gap="xs" maw={360}>
      <MentionTextarea
        aria-label="A message"
        autosize
        people={TAGGABLE}
        issues={ISSUES}
        value={text}
        onChange={setText}
      />
      <Text size="sm">
        <MentionedText text={text} people={TAGGABLE} issues={ISSUES} />
      </Text>
    </Stack>
  );
}

const ISSUES = [
  { number: 42, title: "Replace the pool pump", href: "?issue=42" },
  { number: 7, title: "Paint the lobby and the corridors on every floor", href: "?issue=7" },
];

const TAGGABLE = ["Casey Example", "Namey McFakerson", "Testy Placeholder"].map((name) => ({
  id: name,
  name,
  face: <AccountAvatar name={name} size={28} />,
}));

function Picker({ start }: { start: ReadonlyArray<DirectoryPerson> }) {
  const [picked, setPicked] = useState(start);
  return (
    <PeoplePicker
      value={picked}
      onChange={setPicked}
      presence={(person, face) => (
        <StatusDotOn
          color={ONLINE.get(person.id) === "idle" ? "yellow" : "teal"}
          avatar={32}
          hidden={!ONLINE.has(person.id)}
        >
          {face}
        </StatusDotOn>
      )}
    />
  );
}

/** A message that holds only the email of who it mentions, read with `usePeople`. */
function Message({ mentions }: { mentions: string }) {
  const [person] = usePeople([mentions]);
  return (
    <Text size="sm" component="div">
      Can you check this before it lands, {person ? <PersonMention person={person} /> : mentions}?
    </Text>
  );
}

export function PeoplePicking() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="People picker"
        description="Find coworkers by name or email, and name them in a message, from one people source."
        entries={["PeoplePicker", "PersonMention", "MentionTextarea", "usePeople"]}
      />

      <Entry
        name="PeoplePicker"
        from="@graffiti/ui/people/PeoplePicker"
        purpose="A field that picks people as chips, searching as you type, with faces, titles, and the app’s presence dots. It offers only people the source knows, so it serves mentions too. It searches the source a PeopleProvider sets once around the app."
        props={[
          ["value, onChange", "who’s picked, as directory people"],
          ["presence", "wraps each face to add the app’s online dot"],
          ["placeholder", "Add people by name or email by default"],
        ]}
        insteadOf="a text field of comma-separated emails"
      >
        <Variant label="Connected to the directory, with titles and presence">
          <PeopleProvider source={CONNECTED}>
            <Box maw={480}>
              <Picker start={[directoryPerson("sample-blue", true)]} />
            </Box>
          </PeopleProvider>
        </Variant>
        <Variant label="Standalone, from the app’s own sign-ins">
          <PeopleProvider source={ALONE}>
            <Box maw={480}>
              <Picker start={[]} />
            </Box>
          </PeopleProvider>
        </Variant>
      </Entry>

      <Entry
        name="PersonMention"
        from="@graffiti/ui/people/PersonMention"
        purpose="Someone mentioned in a message: @ and their name on a blue tint, with no photo, so it never reads like a name the page draws, with their email on hover."
        props={[["person", "a directory person, from usePeople when the message holds an email"]]}
        insteadOf="a bold @name in the text"
      >
        <Variant label="In a sentence">
          <PeopleProvider source={CONNECTED}>
            <Message mentions="caseycorp@example.com" />
          </PeopleProvider>
        </Variant>
      </Entry>

      <Entry
        name="MentionTextarea"
        from="@graffiti/ui/people/MentionTextarea"
        purpose="A plain text field where @ offers people, and # issues. It writes @ and their whole name, which MentionedText draws on a tint wherever the text is shown, or a chip with an issue’s number and title, which opens it once shown. Only # and the number are saved."
        props={[
          ["people", "whoever can be mentioned, with their faces"],
          ["issues", "whichever can be named by number, or by pasting a link to one"],
          ["value, onChange", "the text itself"],
        ]}
        insteadOf="a Markdown editor for words that stay plain"
      >
        <Variant label="Typed, and as it’s shown">
          <MentionTextareaDemo />
        </Variant>
      </Entry>

      <Entry
        name="useMentionCandidates"
        from="@graffiti/ui/people/useMentionCandidates"
        purpose="Who a typed @ offers, ranked the same way in every app: the groups an app sets around its composer, in order (whom you mentioned recently, then a project’s members or your team), each person once. With nothing typed, the groups as they are, with no wait; typed, a group’s people stay above a better match in a later one. rankMentionCandidates ranks the same for pickers that aren’t components."
        props={[
          ["query", "what’s typed after the @"],
          ["limit", "how many to offer, 8 by default"],
        ]}
        insteadOf="a picker of its own that lists everyone alphabetically"
      >
        <Variant label="Bare @, then typed">
          <MentionCandidatesProvider groups={MENTION_GROUPS}>
            <MentionCandidatesDemo />
          </MentionCandidatesProvider>
        </Variant>
      </Entry>

      <Entry
        name="usePeople"
        from="@graffiti/client/people/usePeople.ts"
        purpose="Reads the people a list of emails names, in order, from the PeopleProvider’s source. Every call in one render shares one read, and anyone not read yet is left out until they arrive."
        props={[["ids", "emails, as Access verifies them"]]}
        insteadOf="a fetch per message for its author’s name"
      >
        <Variant label="Three mentions, one read">
          <PeopleProvider source={CONNECTED}>
            <Stack gap="xs">
              <Message mentions="sitamet@example.com" />
              <Message mentions="patplaceholder@example.com" />
              <Message mentions="leelorem@example.com" />
            </Stack>
          </PeopleProvider>
        </Variant>
      </Entry>
    </Stack>
  );
}
