import { Sparkline } from "@graffiti/charts/svg/Sparkline.tsx";
import { toggleGroups } from "@graffiti/shared/reactions.ts";
import type { ReactionGroup, Reactor } from "@graffiti/shared/reactions.ts";
import { EmojiReactions } from "@graffiti/ui/EmojiReactions";
import { Pending } from "@graffiti/ui/loading/Pending";
import { Placeholder, PlaceholderShape, PlaceholderText } from "@graffiti/ui/loading/Placeholder";
import { Mark } from "@graffiti/ui/Mark";
import { ReactionChips as SharedReactionChips } from "@graffiti/ui/ReactionChips";
import type { ReactionAddPlacement } from "@graffiti/ui/ReactionChips";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { Tile } from "@graffiti/ui/Tile";
import { Tiles } from "@graffiti/ui/Tiles";
import { useNow } from "@graffiti/ui/TimeProvider";
import { Button, Group, Stack, Text } from "@mantine/core";
import {
  ArrowBendUpLeftIcon,
  ChatsCircleIcon,
  NewspaperIcon,
  SquaresFourIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { ConnectButton, ConnectPrompt } from "../../app/client/ConnectAccess.tsx";
import { PanelPreview } from "../../app/client/home/PanelPreview.tsx";
import { HOME_PANELS } from "../../app/client/home/panels.ts";
import type { PersonLike } from "../../app/client/identity/person.ts";
import { PersonAvatar } from "../../app/client/identity/PersonAvatar.tsx";
import { ReactionChips } from "../../app/client/reactions/ReactionChips.tsx";
import { ReactionRow } from "../../app/client/reactions/ReactionRow.tsx";
import { ServiceMark } from "../../app/client/services/ServiceMark.tsx";
import { ToolTile } from "../../app/client/ToolTile.tsx";
import type { NavTool } from "../../app/tools/registry.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

// The tray's own grid, so the demo lays its tiles out as Add panel does, one a row on a phone.
import trayClasses from "../../app/client/home/AddPanelTray.module.css";

const doNothing = () => {};

/** Three weeks of made-up commits, for a tile's footer. */
const SPARK = [0, 2, 1, 4, 3, 0, 0, 5, 2, 6, 3, 1, 0, 0, 2, 4, 7, 3, 2, 0, 1];

/** A made-up tool that isn't built yet, so its tile shows the Soon badge. */
const PRETEND_TOOL: NavTool = {
  name: () => "Pretend tool",
  href: "/ui",
  description: () => "A tool that doesn’t exist.",
  icon: ChatsCircleIcon,
  services: [],
  color: "teal",
  category: "work",
  comingSoon: { pitch: () => "It doesn’t do anything." },
};

export function Homepage() {
  // Times are offsets from the page's own clock, so the server and the browser agree.
  const now = useNow();
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Homepage"
        description="The pieces every homepage panel is made of. Panels themselves are defined with defineHomePanel in apps/design/src/app/client/home/panels/."
      />

      <Entry
        name="HomeSection"
        from="apps/design/src/app/client/home/HomeSection.tsx"
        purpose="A homepage panel’s Section, which marks itself with its id for link telemetry. Its heading, href, source, and spacing are Section’s, shown under Shell and pages."
      />

      <Entry
        name="PanelPreview"
        from="apps/design/src/app/client/home/PanelPreview.tsx"
        purpose="One homepage panel as a tile, as Add panel lists it: its mark, title, and line, then its body drawn from the simulated preview in its defineHomePanel, zoomed to fit, so it previews alike whatever its source holds. selected rings and checks it, onSelect makes the whole tile add or remove it, and needs fades it with the header’s connect marking for a service the viewer hasn’t connected."
      >
        <Variant label="on the homepage, to add, and needing a connection">
          <ul className={trayClasses.tiles}>
            {(["services", "news", "watched"] as const).map((id) => {
              const panel = HOME_PANELS[id];
              return panel ? (
                <PanelPreview
                  key={id}
                  panel={panel}
                  selected={id === "services"}
                  needs={id === "watched" ? "confluence" : null}
                  onSelect={doNothing}
                />
              ) : null;
            })}
          </ul>
        </Variant>
      </Entry>

      <Entry
        name="ToolTile"
        from="apps/design/src/app/client/ToolTile.tsx"
        purpose="A tool as a Tile: its ToolMark with the unread dot, its name, and its Soon or Alpha badge, dashed while it isn’t built. Stacked, as All tools lays it out, it takes the large mark and its description. Graffiti-only."
      >
        <Variant label="a row, and stacked">
          <Tiles columns={2}>
            <ToolTile tool={PRETEND_TOOL} />
            <ToolTile tool={PRETEND_TOOL} layout="stacked" />
          </Tiles>
        </Variant>
      </Entry>

      <Entry
        name="Tile, Tiles"
        from="@graffiti/ui/Tile"
        wide
        purpose="A way into something: its Mark (or an avatar), its name, and a line under it. Tools, recent pages, people, and teams are all Tiles. It’s Mantine’s Card rendered as the link, so its edge and corner come from the theme. Its end holds a status or a face after the name, and a footer runs across it under the name, above its link, so a sparkline or a button there works on its own while the rest of the tile still opens. Tiles lays them four a row, two on phones."
      >
        <Variant label="with a title, with meta, plain, and a person">
          <Tiles>
            <Tile
              href="/ui"
              mark={<Mark color="orange" icon={NewspaperIcon} />}
              name="Example tool"
              title="A longer description, shown on hover."
            />
            <Tile
              href="/ui"
              mark={<Mark color="blue" icon={SquaresFourIcon} />}
              name="Example wiki page"
              meta="Example space"
            />
            <Tile
              href="/ui"
              mark={<Mark color="teal" icon={ChatsCircleIcon} />}
              name="Inside a dropdown"
              bordered={false}
            />
            <Tile
              href="/ui"
              mark={
                <PersonAvatar
                  person={{ name: "Namey McFakerson", email: null, hasPhoto: false }}
                  size={28}
                  presence={false}
                />
              }
              name="Namey McFakerson"
              meta="Example Team"
            />
          </Tiles>
        </Variant>
        <Variant label="stacked, coming soon, and external">
          <Tiles>
            <Tile
              href="/ui"
              layout="stacked"
              mark={<Mark color="orange" icon={NewspaperIcon} size="lg" />}
              name="Example tool"
              meta="One line on what it’s for, cut off after two lines when it runs long."
            />
            <Tile
              href="/ui"
              soon
              mark={<Mark color="blue" icon={SquaresFourIcon} />}
              name="Not built yet"
              meta="Dashed, with its mark in full color"
            />
            <Tile
              href="https://example.com"
              mark={<Mark color="teal" icon={ChatsCircleIcon} />}
              name="Example site"
              meta="Opens in a new tab"
            />
          </Tiles>
        </Variant>
        <Variant label="with a status at its end and a sparkline in its footer, and a button on a tile with no link">
          <Tiles>
            <Tile
              href="/ui"
              mark={<Mark color="grape" icon={SquaresFourIcon} />}
              name="example-repository"
              meta={
                <>
                  Active{" "}
                  <RelativeTime
                    at={now === null ? undefined : now - 2 * 3_600_000}
                    verb="Active"
                    sentence
                  />
                </>
              }
              end={<StatusDot state="operational" label="Passing" />}
              footer={
                <Sparkline
                  data={SPARK}
                  color="grape"
                  width="100%"
                  label="Commits each day over three weeks"
                  describe={(index) => `${SPARK[index] ?? 0} commits`}
                />
              }
            />
            <Tile
              layout="stacked"
              soon
              mark={<Mark color="teal" icon={ChatsCircleIcon} size="lg" />}
              name="Coming soon"
              meta="What it will do, in a sentence."
              footer={
                <Button component="a" href="/ui" variant="default" size="xs">
                  Open the example
                </Button>
              }
            />
          </Tiles>
        </Variant>
        <Variant label="name undefined, in a page’s preview">
          <Placeholder>
            <Tiles>
              <Tile
                mark={<PlaceholderShape width={28} />}
                name={undefined}
                meta={<PlaceholderText width={70} />}
              />
              <Tile
                mark={<PlaceholderShape width={28} />}
                name={undefined}
                meta={<PlaceholderText width={70} />}
              />
            </Tiles>
          </Placeholder>
        </Variant>
      </Entry>

      <Entry
        name="ReactionChips"
        from="@graffiti/ui/ReactionChips"
        purpose="Reactions on a post, a story, a message, or a line of activity. Each chip is quiet until hovered: its emoji, then one person’s face, a small stack for two or three, or the count past that. Yours is tinted in the page’s accent. Hovering lists who reacted. addAt places the add button: before the chips after a post’s Reply, after them under a story, or floating on a line of activity. Apps pass their own emoji, avatars, and names; Graffiti’s ReactionChips (apps/design/src/app/client/reactions/) passes the company’s emoji, PersonAvatar, and PersonName, and ReactionRow keeps it live for a target (apps/design/src/app/shared/reactions.ts). Put the row inside an element with the reactions-hover class, so the add button shows on hover."
      >
        <Variant label="under a post, after Reply (addAt before)">
          <Group gap={2} className="reactions-hover" align="flex-start">
            <Button
              variant="subtle"
              color="gray"
              size="compact-sm"
              leftSection={<ArrowBendUpLeftIcon size={14} />}
            >
              Reply
            </Button>
            <ReactionsDemo size="sm" addAt="before" initial={POST} />
          </Group>
        </Variant>
        <Variant label="under a story (addAt after)">
          <ReactionsDemo size="sm" addAt="after" initial={STORY} />
        </Variant>
        <Variant label="at the end of an activity line, size xs (addAt float; hover for the add button)">
          <Group gap={8} className="reactions-hover">
            <Text size="sm">Namey McFakerson edited Example wiki page</Text>
            <ReactionsDemo size="xs" addAt="float" initial={[]} />
          </Group>
        </Variant>
        <Variant label="@graffiti/ui’s chips with no renderers: characters and initials">
          <PlainReactionsDemo />
        </Variant>
        <Variant label="ReactionRow loading under a story: the add button’s line, held empty">
          <Placeholder>
            <ReactionRow target="news:blog/example" />
          </Placeholder>
        </Variant>
      </Entry>

      <Entry
        name="EmojiReactions"
        from="@graffiti/ui/EmojiReactions"
        purpose="ReactionChips with a button that adds one of a few emoji: a chip for each one given, then the button. A press shows as saving until onReact resolves, and says why when it didn’t work. The comments on a post and on a vendor use it."
      >
        <Variant label="four to pick from">
          <EmojiReactionsDemo />
        </Variant>
      </Entry>

      <Entry
        name="ConnectPrompt, ConnectButton"
        from="apps/design/src/app/client/ConnectAccess.tsx"
        purpose="Where content needs a service. The first ConnectPrompt on a page draws the panel with every service the page needs; later ones collapse to a line pointing at it. It hides itself once the service is connected, so place it unconditionally. Graffiti’s, from createConnectUI (Connect prompts)."
      >
        <Variant label="ConnectPrompt for Jira (empty here once you’ve connected Jira)">
          <ConnectPrompt service="jira" onConnected={doNothing} />
        </Variant>
        <Variant label="ConnectButton, always shown (it connects for real)">
          <ConnectButton service="confluence" onConnected={doNothing} />
        </Variant>
      </Entry>

      <Entry
        name="ServiceMark unavailable"
        from="apps/design/src/app/client/services/ServiceMark.tsx"
        purpose="Integrations’ mark for a service Graffiti can’t use here, dimmed. Its row says why in one quiet line. Only Integrations and /admin mention such a service: prompts, panels, search rows, and header marks leave it out."
      >
        <Variant label="ServiceMark, available and not">
          <Group gap="xs">
            <ServiceMark service="gitlab" size={18} />
            <ServiceMark service="mcp-portal" size={18} unavailable />
          </Group>
        </Variant>
      </Entry>
    </Stack>
  );
}

const ME: Reactor = { username: "you", name: "Your Name" };
const NAMEY: Reactor = { username: "namey", name: "Namey McFakerson" };
const EXAMPLE: Reactor = { username: "example", name: "Example Person" };
const PRETEND: Reactor = { username: "pretend", name: "Pretend Person" };
const SAMPLE: Reactor = { username: "sample", name: "Sample Human" };

/** Everyone made up, by username, with no photo, so their initials. */
const REACTORS: ReadonlyMap<string, PersonLike> = new Map(
  [ME, NAMEY, EXAMPLE, PRETEND, SAMPLE].map((person) => [
    person.username,
    { name: person.name, email: null, hasPhoto: false },
  ]),
);

function demoGroup(emoji: string, ...people: Array<Reactor>): ReactionGroup {
  return { emoji, count: people.length, mine: people.includes(ME), people };
}

/** One person, many with you among them, and a few. */
const POST: Array<ReactionGroup> = [
  demoGroup("🎉", NAMEY),
  demoGroup("👍", EXAMPLE, ME, PRETEND, SAMPLE, NAMEY),
  demoGroup("👀", ME, PRETEND),
];

const STORY: Array<ReactionGroup> = [demoGroup("🎉", NAMEY, EXAMPLE, PRETEND), demoGroup("👀", ME)];

/** A row of reactions kept in local state, toggled as the real one would be. */
function ReactionsDemo({
  size,
  addAt,
  initial,
}: {
  size: "xs" | "sm";
  addAt: ReactionAddPlacement;
  initial: Array<ReactionGroup>;
}) {
  const [groups, setGroups] = useState(initial);
  // Client-only like the real row: company emoji come from fate, which the server didn't fetch.
  return (
    <Pending clientOnly fallback={null} detail="none">
      <ReactionChips
        groups={groups}
        people={REACTORS}
        viewer={ME.username}
        size={size}
        addAt={addAt}
        onToggle={(emoji) => setGroups((current) => toggleGroups(current, emoji, ME))}
      />
    </Pending>
  );
}

/** The shared chips as another app draws them before passing anything of its own. */
function PlainReactionsDemo() {
  const [groups, setGroups] = useState<Array<ReactionGroup>>(POST);
  return (
    <SharedReactionChips
      groups={groups}
      viewer={ME.username}
      onToggle={(emoji) => setGroups((current) => toggleGroups(current, emoji, ME))}
    />
  );
}

function EmojiReactionsDemo() {
  const [groups, setGroups] = useState<Array<ReactionGroup>>(POST);
  return (
    <EmojiReactions
      groups={groups}
      viewer={ME.username}
      size="sm"
      emoji={["👍", "❤️", "🎉", "👀"]}
      onReact={async (emoji) => {
        setGroups((current) => toggleGroups(current, emoji, ME));
        return await Promise.resolve(null);
      }}
    />
  );
}
