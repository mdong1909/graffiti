import { ToolStageBadge } from "@graffiti/shell/ToolStageBadge.tsx";
import { Badge } from "@graffiti/ui/Badge";
import { CountBadge } from "@graffiti/ui/CountBadge";
import { OnLeaveBadge } from "@graffiti/ui/people/OnLeaveBadge";
import { RelationshipBadge } from "@graffiti/ui/people/RelationshipBadge";
import { Group, List, Stack } from "@mantine/core";
import { CubeIcon, SealCheckIcon } from "@phosphor-icons/react";

import { CatalogBadges } from "../../app/client/catalog/CatalogBadges.tsx";
import { defineTool } from "../../app/tools/define.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** Made-up tools at each stage, so ToolStageBadge draws without the registry. */
const SOON_TOOL = defineTool({
  name: () => "Example",
  description: () => "An example tool.",
  icon: CubeIcon,
  color: "plum",
  category: "knowledge",
  services: [],
  comingSoon: { pitch: () => "An example tool that isn’t built yet." },
});
const ALPHA_TOOL = defineTool({
  name: () => "Example",
  description: () => "An example tool.",
  icon: CubeIcon,
  color: "plum",
  category: "knowledge",
  services: [],
  alpha: { reasons: [() => "Only one source so far.", () => "Lists can take a minute to update."] },
});

/** Short labels: Badge and the badges built on it. */
export function BadgesSection() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Badges"
        description="Short labels that say what something is or how it’s doing."
        entries={[
          "Badge",
          "CountBadge",
          "RelationshipBadge",
          "OnLeaveBadge",
          "CatalogBadges",
          "ToolStageBadge",
        ]}
      />

      <Entry
        name="Badge"
        from="@graffiti/ui/Badge"
        purpose="A short sentence-case label, neutral unless it needs someone: Merged stays gray, Needs review gets color. A badge that explains itself ends in an info icon and opens like every info icon: on hover, keyboard focus, or tap, and pinned by a click until Esc or a click outside. Never explain a badge any other way."
        props={[
          ["tone", "neutral, asks, info, positive, warning, or danger"],
          ["variant", "soft or outline"],
          ["size", "xs or sm"],
          ["icon", "before the word"],
          ["tip", "a sentence or two, drawn as a tooltip"],
          ["details", "more than a tip holds, in a popover"],
        ]}
        insteadOf="Mantine’s Badge, which lint bans, or a chip colored by hand"
      >
        <Variant label="Soft, the default">
          <Group gap="xs">
            <Badge>Merged</Badge>
            <Badge tone="asks">Needs review</Badge>
            <Badge tone="danger">Failed</Badge>
          </Group>
        </Variant>
        <Variant label="Outline">
          <Group gap="xs">
            <Badge variant="outline">Draft</Badge>
            <Badge variant="outline" tone="warning">
              Redacted
            </Badge>
          </Group>
        </Variant>
        <Variant label="Small, in a row">
          <Group gap="xs">
            <Badge size="xs">In progress</Badge>
            <Badge size="xs" tone="asks">
              Needs review
            </Badge>
          </Group>
        </Variant>
        <Variant label="With an icon">
          <Badge tone="positive" icon={<SealCheckIcon />}>
            Verified
          </Badge>
        </Variant>
        <Variant label="With a tip">
          <Group gap="xs">
            <Badge size="xs" tone="warning" tip="A reason is required to change it.">
              Careful
            </Badge>
            <Badge tip="Anyone signed in can read it.">Public</Badge>
          </Group>
        </Variant>
        <Variant label="With details">
          <Badge
            size="xs"
            details={{
              label: "Why Example is in alpha",
              title: "Example is in alpha",
              content: (
                <List size="sm" spacing={4} c="dimmed">
                  <List.Item>Only one source so far.</List.Item>
                  <List.Item>Lists can take a minute to update.</List.Item>
                </List>
              ),
            }}
          >
            Alpha
          </Badge>
        </Variant>
      </Entry>

      <Entry
        name="CountBadge"
        from="@graffiti/ui/CountBadge"
        purpose="How many things wait, beside a menu item, tab, or heading: the number alone in tabular figures, and nothing at zero. Neutral for a plain count, asks when they wait on the viewer, danger when one is urgent."
        props={[
          ["count", "nothing at 0"],
          ["tone", "neutral, asks, warning, or danger"],
          ["more", "says there are at least that many, when the rest can’t be counted"],
          ["label", "the rest of the sentence for screen readers: to connect"],
        ]}
        insteadOf="a Badge with a number in it, or a count drawn by hand after a label"
      >
        <Variant label="Neutral">
          <CountBadge count={12} />
        </Variant>
        <Variant label="Waiting on you">
          <CountBadge count={3} tone="asks" label="to connect" />
        </Variant>
        <Variant label="Urgent">
          <CountBadge count={2} tone="danger" label="to review" />
        </Variant>
        <Variant label="At least that many">
          <CountBadge count={15} more label="new" />
        </Variant>
      </Entry>

      <Entry
        name="RelationshipBadge"
        from="@graffiti/ui/people/RelationshipBadge"
        imports={`import { RelationshipBadge } from "@graffiti/ui/people/RelationshipBadge"`}
        purpose="How a person or team relates to you, on their profile and hover card. Your own chain, reports, and team get the info tone."
        props={[
          ["relationship", "kind and label, from fate"],
          ["size", "xs or sm"],
        ]}
      >
        <Variant label="Your chain or team">
          <Group gap="xs">
            <RelationshipBadge relationship={{ kind: "manager", label: "Your manager" }} />
            <RelationshipBadge relationship={{ kind: "team", label: "On your team" }} />
          </Group>
        </Variant>
        <Variant label="Further out">
          <RelationshipBadge relationship={{ kind: "department", label: "Your department" }} />
        </Variant>
        <Variant label="Small">
          <RelationshipBadge relationship={{ kind: "teammate", label: "Teammate" }} size="xs" />
        </Variant>
      </Entry>

      <Entry
        name="OnLeaveBadge"
        from="@graffiti/ui/people/OnLeaveBadge"
        imports={`import { OnLeaveBadge } from "@graffiti/ui/people/OnLeaveBadge"`}
        purpose="Someone away from work, on their profile and hover card, and in a list of people in place of their local time, which would read as whether they’re around."
        props={[["size", "xs or sm"]]}
      >
        <Variant label="On a profile">
          <OnLeaveBadge />
        </Variant>
        <Variant label="In a list or on a card">
          <OnLeaveBadge size="xs" />
        </Variant>
      </Entry>

      <Entry
        name="CatalogBadges"
        from="apps/design/src/app/client/catalog/CatalogBadges.tsx"
        imports={`import { CatalogBadges } from "../../app/client/catalog/CatalogBadges.tsx"`}
        purpose="A service’s or system’s availability tier and FIPS status from Backstage, on its page’s header, each with a tip saying what it means. Tiers 0 and 1 stand out; out-of-scope FIPS shows nothing."
        props={[
          ["availabilityTier", "0 to 4, or null"],
          ["fips", "compliant, required, pending, or null"],
        ]}
      >
        <Variant label="Tier 1, FIPS compliant">
          <Group gap="xs">
            <CatalogBadges availabilityTier={1} fips="compliant" />
          </Group>
        </Variant>
        <Variant label="Tier 3, FIPS required">
          <Group gap="xs">
            <CatalogBadges availabilityTier={3} fips="required" />
          </Group>
        </Variant>
        <Variant label="No tier, FIPS pending">
          <Group gap="xs">
            <CatalogBadges availabilityTier={null} fips="pending" />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="ToolStageBadge"
        from="@graffiti/shell/ToolStageBadge.tsx"
        purpose="How far along a tool is, beside its name wherever it’s listed and in the header. Draws nothing for a tool that’s ready."
        props={[
          [
            "tool",
            "its definition; comingSoon or alpha set the stage, and alpha: true gives no reasons",
          ],
          ["explains", "false for only the word, inside a control that can’t hold a button"],
          ["isShort", "draws alpha as the Greek letter α, for a phone’s tab"],
        ]}
      >
        <Variant label="Coming soon">
          <ToolStageBadge tool={SOON_TOOL} />
        </Variant>
        <Variant label="Alpha, opening its reasons">
          <ToolStageBadge tool={ALPHA_TOOL} />
        </Variant>
        <Variant label="Alpha, with no reasons to open">
          <ToolStageBadge tool={{ name: () => "Example", alpha: true }} />
        </Variant>
        <Variant label="Alpha, inside an option in Search">
          <ToolStageBadge tool={ALPHA_TOOL} explains={false} />
        </Variant>
        <Variant label="Alpha, on a phone’s tab">
          <ToolStageBadge tool={ALPHA_TOOL} isShort />
        </Variant>
      </Entry>
    </Stack>
  );
}
