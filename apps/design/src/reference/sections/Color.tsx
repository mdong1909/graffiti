import "@graffiti/ui/theme/chart-colors.css";
import "@mantine/core/styles/Chip.layer.css";
import "@mantine/core/styles/ColorSwatch.layer.css";
import {
  ACCENT_CLASS,
  IDENTITY_ACCENTS,
  SERIES_COLORS,
  TOOL_COLORS,
  accentStyle,
  seriesColor,
  seriesSwatch,
  toolColorVars,
} from "@graffiti/shared/theme/color.ts";
import { Badge, toneColor } from "@graffiti/ui/Badge";
import type { BadgeTone } from "@graffiti/ui/Badge";
import { Mark } from "@graffiti/ui/Mark";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { initialsFavicon } from "@graffiti/ui/theme/accentFill";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  ColorSwatch,
  Group,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Tooltip,
  useMantineTheme,
} from "@mantine/core";
import { CubeIcon, FolderSimpleIcon } from "@phosphor-icons/react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const SCALES = [
  ["spruce", "Spruce, Graffiti’s own"],
  ["plum", "Plum"],
  ["electric", "Electric"],
  ["orange", "Orange"],
  ["gray", "Gray"],
  ["dark", "Dark"],
  ["green", "Green"],
  ["yellow", "Yellow"],
  ["red", "Red"],
  ["blue", "Blue"],
] as const;

const SEMANTIC = [
  {
    label: "Surfaces",
    colors: [
      ["canvas", "var(--graffiti-color-canvas)"],
      ["body", "var(--mantine-color-body)"],
      ["default", "var(--mantine-color-default)"],
      ["default-hover", "var(--mantine-color-default-hover)"],
    ],
  },
  {
    label: "Lines",
    colors: [
      ["default-border", "var(--mantine-color-default-border)"],
      ["control-border", "var(--graffiti-color-control-border)"],
    ],
  },
  {
    label: "Scrims",
    colors: [
      ["scrim", "var(--graffiti-color-scrim)"],
      ["scrim-light", "var(--graffiti-color-scrim-light)"],
    ],
  },
  {
    label: "Words",
    colors: [
      ["text", "var(--mantine-color-text)"],
      ["dimmed", "var(--mantine-color-dimmed)"],
      ["placeholder", "var(--mantine-color-placeholder)"],
      ["anchor", "var(--mantine-color-anchor)"],
    ],
  },
] as const;

/** Each tone, the state it's for, and a badge saying one. */
const STATES: ReadonlyArray<{ tone: BadgeTone; label: string; word: string }> = [
  { tone: "neutral", label: "Neutral, for words that only describe", word: "In progress" },
  { tone: "info", label: "Info, for an update or what’s yours", word: "Your team" },
  { tone: "positive", label: "Positive", word: "Operational" },
  { tone: "warning", label: "Warning", word: "Needs review" },
  { tone: "danger", label: "Danger", word: "Failed" },
];

/** The states color-blind safe status colors redraw or keep: positive turns blue beside them. */
const SAFE_STATES = STATES.filter(({ tone }) => ["positive", "warning", "danger"].includes(tone));

/** The palettes, the colors tools and series take, the theme's surfaces, and the state tones. */
/** Names and accents for the initials favicon's demo, one with an emoji kept whole. */
const INITIALS_FAVICON_SAMPLES = [
  ["Graffiti", "violet"],
  ["Banana Inc", "coral"],
  ["🇯🇵 Travel", "teal"],
] as const;

const ACCENT_SAMPLES = ["#099268", "#f08c00"] as const;

/** The same controls, none given a color, so each takes the accent around it. */
function AccentSample() {
  return (
    <Group gap="md">
      <Button size="xs">Save</Button>
      <Button size="xs" variant="light">
        Message
      </Button>
      <Checkbox size="xs" defaultChecked label="Checked" />
      <Switch size="sm" defaultChecked aria-label="On" />
      <Chip size="xs" defaultChecked>
        Mon
      </Chip>
    </Group>
  );
}

/** An open project's tree in one accent: the group wash, its name, and the active row on it. */
function AccentWashSample({ accent }: { accent: string }) {
  const row = { display: "flex", alignItems: "center", gap: 8, height: 32, paddingInline: 8 };
  return (
    <div
      className={ACCENT_CLASS}
      style={{
        ...accentStyle(accent),
        padding: 2,
        borderRadius: 10,
        background: "var(--graffiti-accent-wash-group)",
      }}
    >
      <div style={{ ...row, fontWeight: 600, fontSize: 13 }}>
        <FolderSimpleIcon size={16} color="var(--graffiti-accent-text)" />
        {accent}
      </div>
      <div
        style={{
          ...row,
          fontSize: 13,
          borderRadius: 8,
          background: "var(--graffiti-accent-wash-active)",
        }}
      >
        Active row
      </div>
    </div>
  );
}

export function Color() {
  const theme = useMantineTheme();
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Color"
        description="The theme’s palettes and the colors tools, charts, surfaces, and states take from them."
        entries={[
          "Color scales",
          "PageAccent",
          "Accent washes",
          "Tool colors",
          "Series colors",
          "Semantic colors",
          "States",
        ]}
      />

      <Entry
        name="Color scales"
        from="@graffiti/ui/theme"
        purpose="Each palette’s ten shades, 0 to 9. Spruce is Graffiti’s own: the logo, highlights, and every control whose page has no accent of its own. No tool takes it."
        props={[["color", "a palette, or a shade like gray.6"]]}
      >
        {SCALES.map(([name, label]) => (
          <Variant key={name} label={label}>
            <Group gap={4} wrap="nowrap">
              {theme.colors[name]?.map((shade, index) => (
                <Tooltip key={shade + index} label={`${name}.${index} ${shade}`}>
                  <Box
                    bg={shade}
                    h={32}
                    flex={1}
                    miw={0}
                    style={{ borderRadius: "var(--mantine-radius-xs)" }}
                  />
                </Tooltip>
              ))}
            </Group>
          </Variant>
        ))}
      </Entry>

      <Entry
        name="PageAccent"
        from="@graffiti/ui/PageAccent"
        purpose="A page’s accent, from a person’s or team’s color. Every control without a color takes it, and so do menus and modals opened from the page. Without one it’s spruce, the brand’s. Any color works: the theme keeps its hue and clamps it so white on the fill passes 4.5:1 in light and dark."
        props={[["color", "any #rrggbb"]]}
        insteadOf='color="profile" on each control'
      >
        <Variant label="Spruce, the default">
          <AccentSample />
        </Variant>
        {/* A page has one PageAccent, which also colors <body>; samples side by side each take
            theirs from ACCENT_CLASS, so the default sample stays spruce. */}
        {ACCENT_SAMPLES.map((color) => (
          <Variant key={color} label={color}>
            <div className={ACCENT_CLASS} style={accentStyle(color)}>
              <AccentSample />
            </div>
          </Variant>
        ))}
      </Entry>

      <Entry
        name="Accent washes"
        from="@graffiti/shared/theme/color.ts"
        purpose="The two backgrounds tinted with an accent: --graffiti-accent-wash-group behind a tinted group, like an open project’s tree, and --graffiti-accent-wash-active behind the row you’re on. They’re solid, at a fixed lightness, so every hue gives the same contrast; icons on them take --graffiti-accent-text. Give the element ACCENT_CLASS and accentStyle(accent), with an accent from IDENTITY_ACCENTS for things an app names."
        props={[
          ["IDENTITY_ACCENTS", "the accents an app may give a project or a space"],
          ["accentStyle(accent)", "the seed and each wash’s tuned chroma"],
        ]}
        insteadOf="color-mix(in srgb, var(--accent) 16%, transparent)"
      >
        <SimpleGrid cols={{ base: 2, sm: 4, md: 5 }} spacing="sm">
          {IDENTITY_ACCENTS.map((accent) => (
            <AccentWashSample key={accent} accent={accent} />
          ))}
        </SimpleGrid>
      </Entry>

      <Entry
        name="Initials favicon"
        from="@graffiti/ui/theme/accentFill"
        purpose="A browser tab’s icon for something with a name and an accent but no picture, like a project: its initials, as an avatar picks them, in white on the accent’s fill, with the dark fill when the system is dark. A tab’s icon can’t read the page’s CSS, so the fills are values from accentFill."
        props={[["initialsFavicon(name, accent)", "a data URL for the tab’s icon"]]}
        insteadOf="an SVG favicon drawn by hand"
      >
        <Group gap="md">
          {INITIALS_FAVICON_SAMPLES.map(([name, accent]) => (
            <Stack key={name} gap={4} align="center">
              <img src={initialsFavicon(name, accent)} alt="" width={32} height={32} />
              <Text size="xs" c="dimmed">
                {name}
              </Text>
            </Stack>
          ))}
        </Group>
      </Entry>

      <Entry
        name="Tool colors"
        from="@graffiti/shared/theme/color.ts"
        imports={`import { TOOL_COLORS, toolColorVars, tint, tintText } from "@graffiti/shared/theme/color.ts"`}
        purpose="The colors a tool, mark, or tile can take. toolColorVars sets --tool-color for icons and words and --tool-tint behind them; tintText and tint are the same two values on their own."
        props={[
          ["toolColorVars(color)", "on a tile or row drawn in a tool’s color"],
          ["tintText(name)", "an icon or word on the tint"],
          ["tint(name, percent)", "a faint wash, 16% by default"],
        ]}
        insteadOf="picking a shade per scheme by hand"
        wide
      >
        <Variant label="As a Mark">
          <SimpleGrid cols={{ base: 4, xs: 7, md: 13 }} spacing="xs" verticalSpacing="sm">
            {TOOL_COLORS.map((color) => (
              <Stack key={color} gap={4} align="center">
                <Mark color={color} label={color}>
                  <CubeIcon size={16} />
                </Mark>
                <Text size="xs" c="dimmed" ff="monospace">
                  {color}
                </Text>
              </Stack>
            ))}
          </SimpleGrid>
        </Variant>
        <Variant label="Words and icons on the tint, through toolColorVars">
          <Group gap="xs">
            {TOOL_COLORS.map((color) => (
              <Group
                key={color}
                gap={4}
                wrap="nowrap"
                px={8}
                py={2}
                style={{
                  ...toolColorVars(color),
                  background: "var(--tool-tint)",
                  color: "var(--tool-color)",
                  borderRadius: "var(--mantine-radius-sm)",
                }}
              >
                <CubeIcon size={14} />
                <Text size="xs" fw={500} inherit>
                  {color}
                </Text>
              </Group>
            ))}
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="Series colors"
        from="@graffiti/shared/theme/color.ts"
        imports={`import { SERIES_COLORS, seriesColor, seriesSwatch } from "@graffiti/shared/theme/color.ts"`}
        purpose="What a chart’s series take when they have no color of their own, in this order, gray past the last. Each pair of neighbors passes the colorblind check in light and dark."
        props={[
          ["seriesColor(name)", "in a chart, as a Mantine color"],
          ["seriesSwatch(name)", "for a legend’s or row’s mark, as CSS"],
        ]}
        insteadOf="a palette per chart"
        wide
      >
        <Variant label="In order, then gray">
          <Group gap="md">
            {[...SERIES_COLORS, "gray" as const].map((name, index) => (
              <Group key={name} gap={6} wrap="nowrap">
                <ColorSwatch color={seriesSwatch(name)} size={20} radius="sm" withShadow={false} />
                <Text size="xs" ff="monospace">
                  {index < SERIES_COLORS.length ? `${index + 1}. ${seriesColor(name)}` : "gray.6"}
                </Text>
              </Group>
            ))}
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="Semantic colors"
        from="@graffiti/ui/theme"
        purpose="What surfaces, lines, and words read, so a page keeps up with the scheme. Panels sit on the canvas; hairlines take default-border and controls the stronger control-border. Whatever takes the page over sets it back with a scrim: scrim behind the tour and under marks on a photo, scrim-light behind a panel like search. Links take the color of the words around them."
      >
        {SEMANTIC.map(({ label, colors }) => (
          <Variant key={label} label={label}>
            <Stack gap={6}>
              {colors.map(([name, value]) => (
                <Group key={name} gap="xs" wrap="nowrap">
                  <ColorSwatch color={value} size={20} radius="sm" />
                  <Text size="xs" ff="monospace">
                    {name}
                  </Text>
                </Group>
              ))}
            </Stack>
          </Variant>
        ))}
      </Entry>

      <Entry
        name="States"
        from="packages/ui/src/Badge.tsx"
        imports={`import { toneColor, type BadgeTone } from "@graffiti/ui/Badge"`}
        purpose="Every state is one of six tones, and toneColor gives a tone’s color for a dot or bar beside a badge. Neutral unless it needs someone."
        props={[["toneColor(tone)", "for a StatusDot, a bar, or anything beside a badge"]]}
        insteadOf="drawn dots and hand-picked badge colors"
      >
        {STATES.map(({ tone, label, word }) => (
          <Variant key={tone} label={label}>
            <Group gap="sm" wrap="nowrap">
              <StatusDot color={toneColor(tone)} />
              <Badge tone={tone}>{word}</Badge>
              <Text size="xs" c="dimmed" ff="monospace">
                {toneColor(tone)}
              </Text>
            </Group>
          </Variant>
        ))}
        <Variant label="Color-blind safe, as the Status colors setting draws them (data-graffiti-status)">
          <Group gap="sm" data-graffiti-status="safe">
            {SAFE_STATES.map(({ tone, word }) => (
              <Group key={tone} gap={6} wrap="nowrap">
                <StatusDot color={toneColor(tone)} />
                <Badge tone={tone}>{word}</Badge>
              </Group>
            ))}
          </Group>
        </Variant>
      </Entry>
    </Stack>
  );
}
