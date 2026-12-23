import { countryName } from "@graffiti/shared/format/format.js";
import type { OverlapStackKind } from "@graffiti/shared/overlapStack.ts";
import { ToolMark } from "@graffiti/shell/ToolMark.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { Mark } from "@graffiti/ui/Mark";
import { OverlapStack } from "@graffiti/ui/OverlapStack";
import type { OverlapStackItem } from "@graffiti/ui/OverlapStack";
import { CountryFlag, flagStackItem } from "@graffiti/ui/people/CountryFlag";
import { PriorityMark } from "@graffiti/ui/PriorityMark";
import { StatusDotOn } from "@graffiti/ui/StatusDot";
import { Group, Paper, Stack, Text, ThemeIcon } from "@mantine/core";
import {
  BookOpenTextIcon,
  ChatsCircleIcon,
  KanbanIcon,
  MagnifyingGlassIcon,
  PlugsConnectedIcon,
} from "@phosphor-icons/react";

import { IssueTypeMark } from "../../app/client/home/IssueTypeMark.tsx";
import { TenureMark } from "../../app/client/identity/TenureMark.tsx";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const PRIORITIES = [
  { priority: 1, label: "P1, critical" },
  { priority: 2, label: "P2, high" },
  { priority: 3, label: "P3, medium" },
  { priority: 4, label: "P4, low" },
  { priority: null, label: "No priority" },
] as const;

const ISSUE_TYPES = [
  { type: "Bug", label: "Bug" },
  { type: "Story", label: "Story" },
  { type: "Task", label: "Task" },
  { type: "Epic", label: "Epic" },
  { type: "Spike", label: "Any other type" },
] as const;

const NAMES = [
  "Namey McFakerson",
  "Fakey McFakeface",
  "Example Person",
  "Pretend Colleague",
  "Mock Teammate",
  "Stubby McStubface",
  "Testy McTestface",
  "Sample Someone",
  "Dummy Data",
] as const;

const FACES: ReadonlyArray<OverlapStackItem> = NAMES.map((name) => ({
  key: name,
  name,
  mark: <AccountAvatar name={name} size={24} />,
}));

const REVIEWERS: ReadonlyArray<OverlapStackItem> = NAMES.map((name, index) => ({
  key: `reviewer ${name}`,
  name,
  mark: (
    <StatusDotOn color={index === 1 ? "orange" : "teal"} avatar={20} hidden={index > 1}>
      <AccountAvatar name={name} size={20} />
    </StatusDotOn>
  ),
}));

const SERVICES: ReadonlyArray<OverlapStackItem> = (
  [
    ["Example wiki", "cyan", BookOpenTextIcon],
    ["Example connector", "pink", PlugsConnectedIcon],
    ["Example chat", "violet", ChatsCircleIcon],
    ["Example board", "blue", KanbanIcon],
    ["Example search", "gray", MagnifyingGlassIcon],
    ["Example docs", "orange", BookOpenTextIcon],
  ] as const
).map(([name, color, icon]) => ({
  key: name,
  name,
  mark: <Mark color={color} icon={icon} size="xs" />,
}));

const COUNTRIES = ["JP", "CH", "PT", "US", "DE", "NP", "SG"].map((code) => flagStackItem(code));

/** A stack of one, two, three, and more than fit. */
function StackCounts({
  items,
  size,
  of,
}: {
  items: ReadonlyArray<OverlapStackItem>;
  size: number;
  of?: OverlapStackKind;
}) {
  return (
    <Group gap="xl">
      {[1, 2, 3, items.length].map((count) => (
        <OverlapStack key={count} of={of} items={items.slice(0, count)} size={size} max={3} />
      ))}
    </Group>
  );
}

/** Small glyphs and tinted chips a row or heading leads with, and keys. */
export function MarksSection() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Marks"
        description="Small glyphs and tinted chips that say what kind of thing something is, and the keys that do it."
        entries={[
          "Mark",
          "OverlapStack",
          "CountryFlag",
          "ToolMark",
          "ThemeIcon",
          "PriorityMark",
          "IssueTypeMark",
          "TenureMark",
        ]}
      />

      <Entry
        name="Mark"
        from="@graffiti/ui/Mark"
        purpose="A colored squircle that says what something is: a tool, an integration, a source, a kind, or a severity. The theme’s flat tint, so it matches every other tinted chip. Four sizes: xs inline and in lines, sm in rows and tiles, md in cards, lg in a grid of tools or an empty page. Make it differ between rows, by source, type, or severity, or it says nothing."
        props={[
          ["color", "a tool color or gray, per kind"],
          ["icon", "drawn at the size’s glyph; or children, a short label"],
          ["size", "xs 20, sm 28 (default), md 40, or lg 56"],
          ["label", "read aloud instead of the mark"],
          ["unread", "the bell’s red dot on its corner"],
        ]}
        insteadOf="a ThemeIcon or a tinted box with a size of its own, and RowMark, now an alias of it"
      >
        <Variant label="Four sizes">
          <Group gap="sm" align="center">
            <Mark color="cyan" icon={BookOpenTextIcon} size="xs" />
            <Mark color="cyan" icon={BookOpenTextIcon} size="sm" />
            <Mark color="cyan" icon={BookOpenTextIcon} size="md" />
            <Mark color="cyan" icon={BookOpenTextIcon} size="lg" />
          </Group>
        </Variant>
        <Variant label="With a short label">
          <Group gap="xs">
            <Mark color="red" label="P1">
              P1
            </Mark>
            <Mark color="orange" label="P2">
              P2
            </Mark>
          </Group>
        </Variant>
        <Variant label="Unread, and gray for anything else">
          <Group gap="sm">
            <Mark color="pink" icon={PlugsConnectedIcon} unread />
            <Mark color="gray" icon={MagnifyingGlassIcon} label="Other" />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="OverlapStack"
        from="@graffiti/ui/OverlapStack"
        purpose="A few things overlapping in a row, then +N: people, teams, services, flags. The most important comes first and sits on top. A thin gap between them shows whatever the stack is on, and one alone has nothing around it. +N lists the ones left out, each with its mark and name, on hover, focus, or a click, and in a sheet on a phone. Who’s online isn’t shown in a stack; an item with a state of its own keeps its dot."
        props={[
          [
            "items",
            "everything in it, each a key, a name, and its mark, with a label to link its name",
          ],
          ["of", "people (default), marks, or flags, which sets how far they overlap"],
          ["size", "each one’s width in pixels"],
          ["max", "how many show before +N, 5 by default, or fit for as many as there’s room for"],
          [
            "aria-hidden",
            "for a stack that’s only a hint, named by what it’s in; +N is then only a count",
          ],
        ]}
        insteadOf="a negative margin between siblings, a +N drawn by hand, or Mantine’s Avatar.Group"
      >
        <Variant label="People">
          <StackCounts items={FACES} size={24} />
        </Variant>
        <Variant label="Services">
          <StackCounts of="marks" items={SERVICES} size={20} />
        </Variant>
        <Variant label="Reviewers, with who approved and who asked for changes">
          <StackCounts items={REVIEWERS} size={20} />
        </Variant>
        <Variant label="Countries">
          <StackCounts of="flags" items={COUNTRIES} size={16} />
        </Variant>
        <Variant label="As many as fit">
          <Stack gap="xs">
            {[240, 150, 80].map((width) => (
              <Paper key={width} withBorder w={width} p={6} display="flex">
                <OverlapStack items={[...FACES, ...REVIEWERS]} size={24} max="fit" />
              </Paper>
            ))}
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="CountryFlag"
        from="@graffiti/ui/people/CountryFlag"
        purpose="A country’s flag, drawn the same on every device, in its own colors with a thin edge that keeps a white one whole. A page loads only the flags it shows. A country with no flag here, or none known, is a map pin."
        props={[
          ["code", "the ISO 3166 code, or null"],
          ["size", "its width in pixels, 16 by default; it’s two thirds as tall"],
          ["named", "reads the country’s name aloud, where it isn’t written beside the flag"],
        ]}
        insteadOf="a flag emoji, which each system draws its own way and Windows doesn’t draw at all"
      >
        <Variant label="Beside a name, in a tip or a list">
          <Group gap="lg">
            {["JP", "PT", "CH", "NP"].map((code) => (
              <Group key={code} gap={6}>
                <CountryFlag code={code} />
                <Text size="sm">{countryName(code)}</Text>
              </Group>
            ))}
          </Group>
        </Variant>
        <Variant label="Larger, and with no country known">
          <Group gap="sm">
            <CountryFlag code="JP" size={24} named />
            <CountryFlag code="JP" size={36} named />
            <CountryFlag code={null} />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="ToolMark"
        from="@graffiti/shell/ToolMark.tsx"
        purpose="A tool’s Mark: its icon on its color’s tint, the same wherever the tool appears, from its tile to its header, search, and the bell. Pass the tool."
        props={[
          ["tool", "anything with an icon and a color"],
          ["size", "as Mark’s"],
        ]}
        insteadOf="drawing a tool’s icon in its color by hand"
      >
        <Variant label="xs in a header, sm in a tile, lg in All tools">
          <Group gap="sm" align="center">
            <ToolMark tool={{ icon: BookOpenTextIcon, color: "cyan" }} size="xs" />
            <ToolMark tool={{ icon: BookOpenTextIcon, color: "cyan" }} />
            <ToolMark tool={{ icon: BookOpenTextIcon, color: "cyan" }} size="lg" />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="ThemeIcon"
        from="@mantine/core"
        purpose="Mantine’s tinted squircle, which Mark is built on. Reach for Mark; use ThemeIcon directly only for its default variant, a neutral gray box for a result with no kind of its own."
        props={[["variant", "default, for a neutral result"]]}
      >
        <Variant label="Default, for a neutral result">
          <ThemeIcon variant="default" size={28} c="dimmed">
            <MagnifyingGlassIcon size={16} />
          </ThemeIcon>
        </Variant>
      </Entry>

      <Entry
        name="PriorityMark"
        from="@graffiti/ui/PriorityMark"
        purpose="A priority on the P-scale as a shape and a color, so it reads without color too. From 28px, a row’s mark, every priority carries its number. priorityColor and priorityName, from @graffiti/shared/priority.ts, are the one map from a priority to its color and name."
        props={[
          ["priority", "1 to 4, or null"],
          ["size", "16 by default; 28 draws the number"],
          ["muted", "an outline around a wash of its color, for something silenced or resolved"],
        ]}
        insteadOf="a P1 badge, or a color picked per priority"
      >
        {PRIORITIES.map(({ priority, label }) => (
          <Variant key={label} label={label}>
            <Group gap="sm">
              <PriorityMark priority={priority} />
              <PriorityMark priority={priority} size={28} />
            </Group>
          </Variant>
        ))}
        <Variant label="Muted">
          <Group gap="sm">
            {[1, 2, 3].map((priority) => (
              <PriorityMark key={priority} priority={priority} size={28} muted />
            ))}
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="IssueTypeMark"
        from="apps/design/src/app/client/home/IssueTypeMark.tsx"
        imports={`import { IssueTypeMark } from "../../app/client/home/IssueTypeMark.tsx"`}
        purpose="A Jira issue’s type as its row’s mark, in Jira’s own color for each, so a bug and a story don’t look alike."
        props={[["type", "the issue type’s name, as Jira gives it"]]}
      >
        {ISSUE_TYPES.map(({ type, label }) => (
          <Variant key={type} label={label}>
            <IssueTypeMark type={type} />
          </Variant>
        ))}
      </Entry>

      <Entry
        name="TenureMark"
        from="apps/design/src/app/client/identity/TenureMark.tsx"
        imports={`import { TenureMark } from "../../app/client/identity/TenureMark.tsx"`}
        purpose="How long someone has been at the company: the count of years in a blue Mark, with a sprout from one year, a star from five, and a crown from ten on its corner. Nothing in their first year. Its tooltip opens on hover, focus, and tap."
        props={[["tenure", "years and anniversary, from fate"]]}
      >
        <Variant label="From one year">
          <TenureMark tenure={{ years: 1, anniversary: false }} />
        </Variant>
        <Variant label="From five years">
          <TenureMark tenure={{ years: 5, anniversary: false }} />
        </Variant>
        <Variant label="From ten years">
          <TenureMark tenure={{ years: 10, anniversary: false }} />
        </Variant>
        <Variant label="On an anniversary">
          <TenureMark tenure={{ years: 3, anniversary: true }} />
        </Variant>
      </Entry>
    </Stack>
  );
}
