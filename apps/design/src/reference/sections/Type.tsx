import { AnchorHeading } from "@graffiti/ui/AnchorHeading";
import { KeyCaps } from "@graffiti/ui/KeyCaps";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { useNow } from "@graffiti/ui/TimeProvider";
import { Anchor, Code, Stack, Text, Title } from "@mantine/core";
import { GearSixIcon } from "@phosphor-icons/react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const HEADINGS = [
  { order: 1, label: "h1, 24px: a page’s title", sample: "Example Team" },
  { order: 3, label: "h3, 18px: a thing’s name", sample: "Example wiki page" },
  { order: 4, label: "h4, 15px: a card’s title", sample: "Waiting on you" },
  { order: 6, label: "h6, 13px: a section’s label", sample: "Recent deploys" },
] as const;

const SIZES = [
  { size: "xs", label: "xs, 12px: meta lines and badges" },
  { size: "sm", label: "sm, 13px: rows and controls" },
  { size: "md", label: "md, 14px: body" },
  { size: "lg", label: "lg, 16px" },
  { size: "xl", label: "xl, 20px" },
] as const;

/** The theme's type: Inter for headings and text, Fira Code for code. */
/** A dimmed line saying when something changed, five minutes before now, drawn by `RelativeTime`. */
function UpdatedLine({ size }: { size: "sm" | "xs" }) {
  const now = useNow();
  return (
    <Text size={size} c="dimmed">
      Updated <RelativeTime at={now === null ? undefined : now - 5 * 60_000} sentence />
    </Text>
  );
}

export function TypeSection() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Type"
        description="Inter for headings and text, Fira Code for code. Nothing under 12px."
        entries={["Headings", "AnchorHeading", "Text", "Mono"]}
      />

      <Entry
        name="Headings"
        from="@mantine/core"
        imports={`import { Title } from "@mantine/core"`}
        purpose="Four steps, since a page rarely uses more than two levels: the header already names the page. Semibold, with balanced lines. A page’s title is a Title; every heading under it is an AnchorHeading, so it can be linked to."
        props={[
          ["order", "the level in the page’s outline"],
          ["size", "h1, h3, h4, or h6, when the look differs from the level"],
        ]}
      >
        {HEADINGS.map(({ order, label, sample }) => (
          <Variant key={order} label={label}>
            <Title order={order}>{sample}</Title>
          </Variant>
        ))}
      </Entry>

      <Entry
        name="AnchorHeading"
        from="@graffiti/ui/AnchorHeading"
        purpose="Every heading under a page’s title that someone might link to: a Title whose anchor is its text as a slug. Clicking it puts the anchor in the URL’s hash, a link mark shows on hover and focus, and its right-click menu has Copy link to section. A page opened with the hash scrolls to it. Section draws one for its heading; inside SectionLinks value={false}, as in a modal or the Help panel, it’s a plain heading."
        props={[
          ["order", "the level in the page’s outline, 2 by default"],
          ["size, c, fw, ff", "Title’s props, for its look"],
          ["anchor", "the hash, for a heading that isn’t text or repeats another’s"],
          ["id", "the heading’s own, when an element around it carries the anchor"],
          ["href, onClick", "the heading leads elsewhere, with the mark beside it"],
          ["icon", "before the text"],
        ]}
        insteadOf="a Title or an h2 of your own, or an anchor link made by hand"
      >
        <Variant label="a part of a page">
          <AnchorHeading order={3} anchor="ui-anchor-heading-part">
            Install the CLI
          </AnchorHeading>
        </Variant>
        <Variant label="quiet, as a section’s">
          <AnchorHeading anchor="ui-anchor-heading-quiet" size="h6" c="dimmed" fw={500}>
            Recent deploys
          </AnchorHeading>
        </Variant>
        <Variant label="with an icon">
          <AnchorHeading
            anchor="ui-anchor-heading-icon"
            size="h6"
            c="dimmed"
            fw={500}
            icon={GearSixIcon}
          >
            General
          </AnchorHeading>
        </Variant>
        <Variant label="href, with the mark beside it">
          <AnchorHeading anchor="ui-anchor-heading-href" href="/ui" size="h6" c="dimmed" fw={500}>
            Your team
          </AnchorHeading>
        </Variant>
      </Entry>

      <Entry
        name="Text"
        from="@mantine/core"
        imports={`import { Text } from "@mantine/core"`}
        purpose="Body text is 14px, one step denser than Mantine’s; rows and controls are 13px. Dimmed is for what’s secondary, never for the main point. The Text size setting raises every size a step, through the theme’s variables, so text drawn at a theme size follows it and text in pixels doesn’t. Body text fills its width and wraps pretty; only headings, centered text, empty states, and tour cards balance their lines."
        props={[
          ["size", "xs, sm, or md, rarely lg or xl"],
          ["c", "dimmed, for secondary words"],
          ["truncate", "for a line that mustn’t wrap"],
        ]}
      >
        {SIZES.map(({ size, label }) => (
          <Variant key={size} label={label}>
            <Text size={size}>Edited by Namey McFakerson</Text>
          </Variant>
        ))}
        <Variant label="Dimmed">
          <UpdatedLine size="sm" />
        </Variant>
        <Variant label="Larger, as the Text size setting draws it (data-graffiti-text)">
          <Stack gap={4} data-graffiti-text="larger">
            <Text size="sm">Edited by Namey McFakerson</Text>
            <UpdatedLine size="xs" />
          </Stack>
        </Variant>
        <Variant label="Wrapped: the theme balances the lines, so none ends on a word or two">
          <Text size="sm" maw={360}>
            Example data loads with your own account, so you only see what you have access to.
          </Text>
        </Variant>
        <Variant label="Inline marks">
          <Text size="sm">
            Open the <Anchor href="#">example wiki page</Anchor>, run <Code>cfi graffiti</Code>, or
            press <KeyCaps keys={["mod", "K"]} />. <b>Bold</b> and <i>italic</i> too.
          </Text>
        </Variant>
      </Entry>

      <Entry
        name="Mono"
        from="@mantine/core"
        imports={`import { Code } from "@mantine/core"`}
        purpose="Fira Code by default, for code, commands, IDs, and paths. Code draws it on a faint box; the ff prop sets it on plain text."
        props={[
          ["block", "for more than one line"],
          ["ff", "monospace, on Text for ids in a row"],
        ]}
      >
        <Variant label="Inline">
          <Text size="sm">
            Set <Code>EXAMPLE_HOME</Code> first.
          </Text>
        </Variant>
        <Variant label="On plain text">
          <Text size="sm" ff="monospace">
            FAKE-1234
          </Text>
        </Variant>
        <Variant label="Block">
          <Code block>{`aube install
aube run dev`}</Code>
        </Variant>
      </Entry>
    </Stack>
  );
}
