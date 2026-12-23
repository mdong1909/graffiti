import { useTextMarks } from "@graffiti/client/presence/textMarks.ts";
import type { TextMark } from "@graffiti/client/presence/textMarks.ts";
import { isNode } from "@graffiti/shared/dom.ts";
import type { PresencePerson } from "@graffiti/shared/presence/person.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { MessageRow } from "@graffiti/ui/MessageRow";
import { OverlapStack } from "@graffiti/ui/OverlapStack";
import { ClickRipple } from "@graffiti/ui/presence/ClickRipple";
import { CursorTag } from "@graffiti/ui/presence/CursorTag";
import { FieldRing } from "@graffiti/ui/presence/FieldRing";
import { LiveDraft } from "@graffiti/ui/presence/LiveDraft";
import { PresencePeopleButton } from "@graffiti/ui/presence/PresencePeopleButton";
import { PresencePeopleList } from "@graffiti/ui/presence/PresencePeopleList";
import { PresenceStack } from "@graffiti/ui/presence/PresenceStack";
import { RemoteCaret } from "@graffiti/ui/presence/RemoteCaret";
import { RemoteCursor } from "@graffiti/ui/presence/RemoteCursor";
import { RemoteSelection } from "@graffiti/ui/presence/RemoteSelection";
import { SeenBy } from "@graffiti/ui/presence/SeenBy";
import { TypingHops } from "@graffiti/ui/presence/TypingHops";
import { TypingIndicator } from "@graffiti/ui/presence/TypingIndicator";
import { UnreadDivider } from "@graffiti/ui/presence/UnreadDivider";
import { StatusDotOn } from "@graffiti/ui/StatusDot";
import { Button, Group, Paper, Stack, TextInput, Textarea } from "@mantine/core";
import { EyeIcon } from "@phosphor-icons/react";
import { Fragment, useEffect, useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";

import { PREVIEW_PEOPLE } from "../../app/client/home/preview/previewPeople.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

import classes from "./Presence.module.css";

/** Who's on a made-up thread: Blue Sample writes, Sasha and Pat Placeholder see drafts live, Ipsa Ipsum is idle. */
const DEMO_HERE: ReadonlyArray<PresencePerson> = [
  { id: "sample-blue", name: PREVIEW_PEOPLE["sample-blue"].name, color: "blue", state: "writing" },
  {
    id: "caseycorp",
    name: PREVIEW_PEOPLE.caseycorp.name,
    color: "grape",
    state: "viewing",
    live: true,
  },
  { id: "sitamet", name: PREVIEW_PEOPLE.sitamet.name, color: "teal", state: "viewing" },
  {
    id: "patplaceholder",
    name: PREVIEW_PEOPLE.patplaceholder.name,
    color: "indigo",
    state: "viewing",
    live: true,
  },
  { id: "i-p-s-a", name: PREVIEW_PEOPLE["i-p-s-a"].name, color: "lime", state: "idle" },
];

const TOMAS = DEMO_HERE[0] ?? {
  id: "sample-blue",
  name: "Blue Sample",
  color: "blue",
  state: "writing",
};
const SOFIA = DEMO_HERE[4] ?? { id: "i-p-s-a", name: "Ipsa Ipsum", color: "lime", state: "idle" };

/** How long a pointer sits still before its tag folds, as rooms will report idle. */
const DEMO_IDLE_AFTER = 2600;

/** Blue Sample's pointer follows yours across the pad, and folds its tag once you stop. */
function FollowPad() {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [idle, setIdle] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setAt({ x: event.clientX - box.left, y: event.clientY - box.top });
    setIdle(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setIdle(true), DEMO_IDLE_AFTER);
  };
  return (
    <div className={classes.pad} onPointerMove={move} onPointerLeave={() => setAt(null)}>
      {at && <RemoteCursor person={TOMAS} x={at.x} y={at.y} idle={idle} />}
    </div>
  );
}

type DemoClick = {
  key: number;
  x: number;
  y: number;
  target?: { x: number; y: number; width: number; height: number };
};

/** Click anywhere: Blue Sample's pointer goes there and presses, with a ring when it lands on the button. */
function PressPad() {
  const [click, setClick] = useState<DemoClick | null>(null);
  const [pressed, setPressed] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const press = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const hit =
      isNode(event.target) && button.current?.contains(event.target)
        ? button.current.getBoundingClientRect()
        : null;
    setClick({
      key: Date.now(),
      x: event.clientX - box.left,
      y: event.clientY - box.top,
      ...(hit && {
        target: {
          x: hit.left - box.left,
          y: hit.top - box.top,
          width: hit.width,
          height: hit.height,
        },
      }),
    });
    setPressed(false);
    requestAnimationFrame(() => setPressed(true));
  };
  return (
    <div className={classes.pad} onClick={press}>
      <Button ref={button} size="xs" variant="default">
        Share
      </Button>
      {click && (
        <ClickRipple
          key={click.key}
          color={TOMAS.color}
          x={click.x}
          y={click.y}
          target={click.target}
        />
      )}
      {click && (
        <RemoteCursor
          key={`cursor-${click.key}`}
          person={TOMAS}
          x={click.x}
          y={click.y}
          pressed={pressed}
        />
      )}
    </div>
  );
}

const PRIYA = DEMO_HERE[1] ?? TOMAS;
const HANDOVER =
  "The on-call rotation changes every Monday at 10:00 UTC. When someone hands over, they write a short summary of open incidents, anything paged overnight, and what still needs a follow-up.";
const SUMMARY_AT = HANDOVER.indexOf("a short summary");
const PAGED_AT = HANDOVER.indexOf("anything paged");

/** Blue Sample drags a selection forward a word at a time over Sasha's; Ipsa Ipsum's caret sits idle. */
function SharedText() {
  const ref = useRef<HTMLDivElement>(null);
  const [reach, setReach] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setReach((words) => (words + 1) % 9), 420);
    return () => clearInterval(timer);
  }, []);
  const words = HANDOVER.slice(SUMMARY_AT).split(" ");
  const tomasTo = SUMMARY_AT + words.slice(0, reach).join(" ").length;
  const marks: Array<TextMark> = [
    { id: "sample-blue", from: SUMMARY_AT, to: tomasTo, caret: tomasTo },
    { id: "caseycorp", from: PAGED_AT - 18, to: PAGED_AT + 14, caret: PAGED_AT + 14 },
    { id: "i-p-s-a", from: 24, to: 24, caret: 24 },
  ];
  const places = useTextMarks(ref, marks);
  const people = new Map([
    ["sample-blue", TOMAS],
    ["caseycorp", PRIYA],
    ["i-p-s-a", SOFIA],
  ]);
  return (
    <div ref={ref} className={classes.text}>
      {HANDOVER}
      {places.map((place) => {
        const person = people.get(place.id) ?? TOMAS;
        return (
          <Fragment key={place.id}>
            <RemoteSelection color={person.color} rects={place.rects} />
            {place.caret && (
              <RemoteCaret person={person} box={place.caret} idle={place.id === "i-p-s-a"} />
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

const DESCRIPTION =
  "Pages the on-call after five minutes. Escalates to the team lead after fifteen.";
const DRAFT = "Go with the module graph, and run the playground with a .module.css import";

/** A clock for the scripted demos, ticking every `step` milliseconds around a `cycle`. */
function useLoop(step: number, cycle: number) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setAt((t) => (t + step) % cycle), step);
    return () => clearInterval(timer);
  }, [step, cycle]);
  return at;
}

/** Ipsa Ipsum edits the description and Pat Placeholder the title, never locking either. */
function EditedFields() {
  const at = useLoop(60, 9000);
  const sofiaEditing = at >= 800 && at < 7000;
  const typed = Math.min(DESCRIPTION.length, Math.max(0, Math.floor((at - 1300) / 45)));
  const lukasEditing = at >= 2400 && at < 4600;
  const patplaceholder = DEMO_HERE[3] ?? TOMAS;
  return (
    <Stack gap={14} maw={420}>
      <FieldRing person={lukasEditing ? patplaceholder : null}>
        <TextInput size="xs" label="Title" value="Primary on-call" readOnly />
      </FieldRing>
      <FieldRing person={sofiaEditing ? SOFIA : null}>
        <Textarea
          size="xs"
          label="Description"
          value={at >= 7000 ? DESCRIPTION : DESCRIPTION.slice(0, typed)}
          autosize
          minRows={2}
          readOnly
        />
      </FieldRing>
    </Stack>
  );
}

/** Blue Sample types a draft, then selects a phrase to change, on a loop. */
function TypedDraft() {
  const at = useLoop(55, 10_000);
  const typed = Math.min(DRAFT.length, 18 + Math.max(0, Math.floor((at - 400) / 55)));
  const from = DRAFT.indexOf("module graph");
  const reach = Math.min(12, Math.max(0, Math.floor((at - 6200) / 90)));
  const selecting = at >= 6200 && at < 9000;
  return (
    <LiveDraft
      writer={TOMAS}
      text={DRAFT.slice(0, typed)}
      selection={selecting ? { from, to: from + reach } : undefined}
    />
  );
}

/** A message from one of the demo people, for showing where the unread line goes. */
function DemoMessage({ person, text }: { person: PresencePerson; text: string }) {
  return (
    <MessageRow
      author={person.name}
      mark={<AccountAvatar name={person.name} src={person.src} size={28} />}
    >
      {text}
    </MessageRow>
  );
}

export function Presence() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Presence"
        description="Who else is on the same thing, and what they’re doing there. Every piece takes PresencePerson from @graffiti/shared/presence/person.ts, so an app hands the same objects from its room to each."
      />

      <Entry
        name="PresenceStack"
        from="@graffiti/ui/presence/PresenceStack"
        purpose="Who else is on this thing, for its header: faces in their color with first names up to max, then faces and +N. Idle people fade. Hovering a face names that one person; clicking opens the people list. Never you."
        props={[
          ["people", "PresencePerson[] from the room (@graffiti/shared/presence/person.ts)"],
          ["title", "what they’re all on, heading the list: “On this thread”"],
          ["max", "how many get a first name before it turns to faces and +N; 3 by default"],
          ["liveNote", "what an eye on someone means here, for the list"],
        ]}
        insteadOf="a viewers strip or a stack of avatars with rings drawn by hand"
      >
        <Variant label="Up to three, with first names">
          <PresenceStack people={DEMO_HERE.slice(1, 4)} title="On this thread" />
        </Variant>
        <Variant label="Past three, faces and +N">
          <PresenceStack people={DEMO_HERE} title="On this thread" />
        </Variant>
      </Entry>

      <Entry
        name="PresencePeopleList"
        from="@graffiti/ui/presence/PresencePeopleList"
        purpose="The one list every presence mark opens: everyone here by writing, viewing, and idle, writers with hops, and an eye on people who see drafts as they’re written, with a legend when anyone does."
        props={[
          ["people", "PresencePerson[]; live comes from the room, never a client"],
          ["title", "what they’re all on: “On this thread”, “On this page”"],
          ["liveNote", "what the eye means here: “Sees prompts as they’re written”"],
        ]}
      >
        <Variant label="On a thread">
          <Paper withBorder p="md" w="fit-content">
            <PresencePeopleList people={DEMO_HERE} title="On this thread" />
          </Paper>
        </Variant>
      </Entry>

      <Entry
        name="PresencePeopleButton"
        from="@graffiti/ui/presence/PresencePeopleButton"
        purpose="Makes any presence mark open the people list on click, like a composer’s watchers. PresenceStack is already one."
        props={[
          ["label", "the button’s accessible name, since the mark is faces: “Who sees your draft”"],
          ["people, title, liveNote", "as PresencePeopleList takes them"],
        ]}
      >
        <Variant label="Around the people who see a draft as it’s written">
          <PresencePeopleButton
            people={DEMO_HERE}
            title="On this thread"
            label="Who sees your draft"
          >
            <Group gap={6} wrap="nowrap">
              <EyeIcon size={14} color="var(--mantine-color-dimmed)" aria-hidden />
              <OverlapStack
                size={18}
                items={DEMO_HERE.slice(0, 2).map((person) => ({
                  key: person.id,
                  name: person.name,
                  mark: (
                    <AccountAvatar name={person.name} size={18} here={{ color: person.color }} />
                  ),
                }))}
                aria-hidden
              />
            </Group>
          </PresencePeopleButton>
        </Variant>
      </Entry>

      <Entry
        name="TypingIndicator"
        from="@graffiti/ui/presence/TypingIndicator"
        purpose="Who’s typing, where the next message will appear: up to three faces, +N, and one bubble of hops. Names are in the tip and read by screen readers, never drawn. When no one is typing it keeps its height, so the conversation never jumps. People only; an agent draws its own progress."
        props={[
          ["people", "who’s typing, newest last"],
          ["size", "each face in pixels, 22 by default; the bubble scales with it"],
        ]}
        insteadOf="“Sasha is typing…” written out, or dots of an app’s own"
      >
        <Variant label="One, two, and five people">
          <Group gap="xl" align="flex-end">
            <TypingIndicator people={DEMO_HERE.slice(1, 2)} />
            <TypingIndicator people={DEMO_HERE.slice(1, 3)} />
            <TypingIndicator people={DEMO_HERE} />
          </Group>
        </Variant>
        <Variant label="No one, holding its height">
          <Paper withBorder w="fit-content">
            <TypingIndicator people={[]} />
          </Paper>
        </Variant>
      </Entry>

      <Entry
        name="TypingHops"
        from="@graffiti/ui/presence/TypingHops"
        purpose="Three balls hopping in turn, the mark for someone writing: inside TypingIndicator’s bubble and beside a writer in the people list. Still under reduced motion."
        props={[["size", "each ball’s width in pixels, 6 by default"]]}
      >
        <Variant label="At 5, 6, and 8 pixels">
          <Group gap="xl" align="flex-end">
            <TypingHops size={5} />
            <TypingHops />
            <TypingHops size={8} />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="RemoteCursor"
        from="@graffiti/ui/presence/RemoteCursor"
        purpose="Someone else’s pointer: the dart in their color with a thin white edge, and their tag under it, folded while they’re idle. It glides between updates. Only over what anyone can press, positioned against what it was anchored to, never the window."
        props={[
          ["person", "name, src, and color"],
          ["x, y", "where its tip points, in pixels within the nearest positioned parent"],
          ["idle", "folds the tag to their face"],
          ["pressed", "plays the press, as they click"],
        ]}
        insteadOf="a pointer drawn with an app’s own arrow, or the system cursor recolored"
      >
        <Variant label="Moving, and idle">
          <div className={classes.stage}>
            <RemoteCursor person={TOMAS} x={40} y={24} />
            <RemoteCursor person={SOFIA} x={220} y={30} idle />
          </div>
        </Variant>
        <Variant label="Following your pointer across the pad">
          <FollowPad />
        </Variant>
      </Entry>

      <Entry
        name="CursorTag"
        from="@graffiti/ui/presence/CursorTag"
        purpose="Someone’s face and first name on their color: the tag under a RemoteCursor, above a caret, and at the corner of a field they’re editing. Idle folds it to the face."
        props={[
          ["person", "name, src, and color"],
          ["idle", "folds it to their face"],
          ["label", "words instead of the first name"],
        ]}
      >
        <Variant label="Active, idle, and with a label">
          <Group gap="lg">
            <CursorTag person={TOMAS} />
            <CursorTag person={SOFIA} idle />
            <CursorTag person={TOMAS} label="Blue Sample is editing" />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="RemoteCaret"
        from="@graffiti/ui/presence/RemoteCaret"
        purpose="Someone else’s caret: a thin line in their color that never blinks, with their tag above it and the tag’s face centered on the line. It glides as they type, and idle drops the tag. Place it with useTextMarks."
        props={[
          ["person", "name, src, and color"],
          ["box", "the caret’s box from useTextMarks"],
          ["idle", "drops the tag, keeps the line"],
          ["tag", "false inside a FieldRing, which already names them"],
        ]}
      >
        <Variant label="Carets and selections in shared text">
          <SharedText />
        </Variant>
      </Entry>

      <Entry
        name="RemoteSelection"
        from="@graffiti/ui/presence/RemoteSelection"
        purpose="Someone else’s selection: their color’s wash behind each line it covers, blended so overlapping selections mix and the text stays readable."
        props={[
          ["color", "the person’s color"],
          ["rects", "the selection’s boxes from useTextMarks"],
        ]}
      />

      <Entry
        name="useTextMarks"
        from="@graffiti/client/presence/textMarks.ts"
        purpose="Measures where each person’s selection and caret fall in the text inside an element, with Ranges from the real text, again whenever the text, the marks, or its size change. Marks are character offsets into the element’s text. In the editor, use TipTap’s coordsAtPos instead."
        props={[
          ["ref", "the positioned element holding the text, where the marks are drawn"],
          ["marks", "{ id, from, to, caret } for each person"],
        ]}
      />

      <Entry
        name="FieldRing"
        from="@graffiti/ui/presence/FieldRing"
        purpose="Wraps any field someone else may be editing: while person is set, a ring in their color and their tag with a pencil at its corner. It never locks the field."
        props={[
          ["person", "who’s editing it now, or null for no one"],
          ["children", "the field, a Mantine input"],
        ]}
      >
        <Variant label="Two people editing a form">
          <EditedFields />
        </Variant>
      </Entry>

      <Entry
        name="LiveDraft"
        from="@graffiti/ui/presence/LiveDraft"
        purpose="Someone else’s draft as they write it, in the composer’s place: ringed in their color, their tag at the corner, and their caret and selection inside. Only for people the room lets see drafts; everyone else sees TypingIndicator."
        props={[
          ["writer", "name, src, and color"],
          ["text", "the draft so far"],
          ["selection", "{ from, to } offsets into text; the caret sits at the end without one"],
        ]}
      >
        <Variant label="A prompt as it’s written">
          <TypedDraft />
        </Variant>
      </Entry>

      <Entry
        name="SeenBy"
        from="@graffiti/ui/presence/SeenBy"
        purpose="Who has seen something, under it: the blue double check, then their faces, with first names beside them for one or two people and in the tip for more, or Seen by everyone with the same check. Nothing until someone else has seen it, never you, and never a bare number."
        props={[
          [
            "people",
            "everyone but you who has seen it and shares their status: seenBy(marks, { at, you, sharing }) from @graffiti/shared/presence/seen.ts",
          ],
          ["everyone", "every member but you has seen it, from seenBy with members"],
        ]}
        insteadOf="an eye drawn by hand, or “Seen by 4”"
      >
        <Variant label="One person, with their name">
          <SeenBy people={DEMO_HERE.slice(1, 2)} />
        </Variant>
        <Variant label="Two people, with names">
          <SeenBy people={DEMO_HERE.slice(1, 3)} />
        </Variant>
        <Variant label="Three or more, as faces">
          <SeenBy people={DEMO_HERE.slice(1)} />
        </Variant>
        <Variant label="Everyone">
          <SeenBy people={DEMO_HERE.slice(1)} everyone />
        </Variant>
      </Entry>

      <Entry
        name="UnreadDivider"
        from="@graffiti/ui/presence/UnreadDivider"
        purpose="Where what’s new since you last looked begins: a red line reading New and how many, above the first thing newer than your seen mark. Place it between messages, never inside one, so it runs across the avatar column too. Draws nothing when nothing is new."
        props={[["count", "how many are newer than your seen mark"]]}
        insteadOf="a “2 new” line drawn by hand, or one inside a message that starts at its text"
      >
        <Variant label="Between messages, across the avatar column">
          <Stack gap="var(--graffiti-section-gap)" w={520}>
            <DemoMessage person={PRIYA} text="Pushed the fix for the CSS module reload." />
            <UnreadDivider count={2} />
            <DemoMessage person={TOMAS} text="Checked it on the playground: it reloads now." />
            <DemoMessage person={SOFIA} text="Shipping it with the next release." />
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="ClickRipple"
        from="@graffiti/ui/presence/ClickRipple"
        purpose="One ripple in someone’s color where they clicked, and a ring around what they pressed, only for a click that changes something. Mount one per click with its own key, under their RemoteCursor with pressed set."
        props={[
          ["color", "the person’s color"],
          ["x, y", "where the click landed"],
          ["target", "the box of what it pressed, for the ring: x, y, width, height, and radius"],
        ]}
      >
        <Variant label="Click anywhere, or on Share for the ring">
          <PressPad />
        </Variant>
      </Entry>

      <Entry
        name="AvatarPresence"
        from="@graffiti/ui/presence/AvatarPresence"
        purpose="Whether someone has the app open, as a dot on their avatar: teal while they’re online, yellow while they’re idle, nothing while they’re offline. From 48px avatars up, hovering or focusing the dot says which; smaller dots are too small to point at. Drawn here with StatusDotOn, since the real one follows the online room."
        props={[
          ["id", "their id in the online room"],
          ["avatar", "the avatar’s size in pixels, which sizes the dot and turns on its tip"],
          ["tip", "false inside a link or button, which can’t hold the focusable dot"],
        ]}
        insteadOf="“Online now” or “Idle” written beside a large avatar"
      >
        <Variant label="Online and idle at 80 and 48 pixels, with a tip, then 28, without">
          <Group gap="xl" align="flex-end">
            <StatusDotOn color="teal" avatar={80} tip="Online">
              <AccountAvatar name={TOMAS.name} size={80} />
            </StatusDotOn>
            <StatusDotOn color="yellow" avatar={80} tip="Idle">
              <AccountAvatar name={SOFIA.name} size={80} />
            </StatusDotOn>
            <StatusDotOn color="teal" avatar={48} tip="Online">
              <AccountAvatar name={TOMAS.name} size={48} />
            </StatusDotOn>
            <StatusDotOn color="yellow" avatar={48} tip="Idle">
              <AccountAvatar name={SOFIA.name} size={48} />
            </StatusDotOn>
            <StatusDotOn color="teal" avatar={28}>
              <AccountAvatar name={TOMAS.name} size={28} />
            </StatusDotOn>
          </Group>
        </Variant>
      </Entry>
    </Stack>
  );
}
