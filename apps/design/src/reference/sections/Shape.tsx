import { Badge } from "@graffiti/ui/Badge";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Sections } from "@graffiti/ui/Sections";
import {
  ActionIcon,
  Avatar,
  Box,
  Button,
  Checkbox,
  Code,
  Divider,
  Group,
  Paper,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { TextBIcon, TextItalicIcon, LinkSimpleIcon } from "@phosphor-icons/react";

import { Section } from "../../app/client/PageSections.tsx";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** Corners, how round they are, and the space between a page's sections. */
export function Shape() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Shape and space"
        description="Corner radii, the squircles they’re drawn as, and the space between a page’s parts."
        entries={["Radius", "Squircles", "Shadows", "Section spacing", "Card padding", "Divider"]}
      />

      <Entry
        name="Radius"
        from="packages/ui/src/theme/theme.ts"
        purpose="Each step is for one kind of thing, so the same kind is equally round everywhere. Components take theirs from the theme; set one only on something of your own."
        props={[["radius", "xs, sm, md, or lg"]]}
        insteadOf="a border-radius in pixels"
      >
        <Variant label="xs, 4px: bars, cells, swatches, and code">
          <Group gap={6}>
            <Box w={96} h={6} bg="gray.2" style={{ borderRadius: "var(--mantine-radius-xs)" }}>
              <Box w="60%" h="100%" bg="spruce.6" style={{ borderRadius: "inherit" }} />
            </Box>
            <Code>inline</Code>
          </Group>
        </Variant>
        <Variant label="sm, 8px: badges and checkboxes">
          <Group gap={6}>
            <Badge>Open</Badge>
            <Checkbox defaultChecked aria-label="Done" />
          </Group>
        </Variant>
        <Variant label="md, 24px: controls, rows, chips, and avatars">
          <Group gap={6}>
            <Button size="xs">Save</Button>
            <TextInput size="xs" placeholder="Name" w={100} aria-label="Name" />
            <Avatar size={28} name="Namey McFakerson" color="initials" />
          </Group>
        </Variant>
        <Variant label="lg and xl, 32px: panels, cards, and tiles">
          <Paper withBorder radius="lg" w={120} h={64} />
        </Variant>
      </Entry>

      <Entry
        name="Squircles"
        from="packages/ui/src/theme/theme.css"
        imports="corner-shape: round"
        purpose="The theme draws every corner as a squircle. A shape that means a circle or a capsule, like a dot, bar, or marker, sets corner-shape: round beside its radius, or takes the graffiti-round class. A chip or button holding text stays a squircle at any radius, like Badge. Where corner-shape isn’t drawn, theme.css swaps in round radii that cut in as far: 2, 5, 10, and 18px."
        insteadOf="a circle drawn with a 50% radius and no corner-shape"
      >
        <Variant label="Squircle, the default">
          <Paper withBorder radius="lg" w={96} h={56} bg="var(--mantine-color-default-hover)" />
        </Variant>
        <Variant label="Pill, with graffiti-round">
          <Box
            className="graffiti-round"
            w={96}
            h={28}
            bg="spruce.6"
            style={{ borderRadius: 999 }}
          />
        </Variant>
        <Variant label="Circle, with graffiti-round">
          <Box
            className="graffiti-round"
            w={28}
            h={28}
            bg="spruce.6"
            style={{ borderRadius: "50%" }}
          />
        </Variant>
      </Entry>

      <Entry
        name="Shadows"
        from="@graffiti/ui/theme"
        imports="box-shadow: var(--mantine-shadow-md)"
        purpose="Elevation is Mantine’s scale, for floating layers only. Graffiti names the other shadows it uses, and a ring (0 0 0 2px and a color) draws an outline. Anything else fails the raw values check."
        insteadOf="a box-shadow written out"
      >
        <Variant label="Elevation, --mantine-shadow-sm to xl: menus, popovers, and cards being moved">
          <Paper radius="lg" shadow="md" w={120} h={56} />
        </Variant>
        <Variant label="--graffiti-ring-edge: round images and logos">
          <Box
            w={40}
            h={40}
            bg="white"
            style={{
              borderRadius: "var(--mantine-radius-sm)",
              boxShadow: "var(--graffiti-ring-edge)",
            }}
          />
        </Variant>
        <Variant label="--graffiti-shadow-groove and --graffiti-shadow-sheen: a track and its fill">
          <Box
            w={120}
            h={8}
            className="graffiti-round"
            style={{
              borderRadius: 999,
              background: "var(--graffiti-color-bone)",
              boxShadow: "var(--graffiti-shadow-groove)",
            }}
          >
            <Box
              w="60%"
              h="100%"
              bg="spruce.6"
              style={{ borderRadius: "inherit", boxShadow: "var(--graffiti-shadow-sheen)" }}
            />
          </Box>
        </Variant>
        <Variant label="--graffiti-ring-selected: round something picked, in the page’s accent">
          <Box
            w={96}
            h={40}
            style={{
              borderRadius: "var(--mantine-radius-md)",
              boxShadow: "var(--graffiti-ring-selected)",
            }}
          />
        </Variant>
        <Variant label="--graffiti-shadow-glow: round something lit">
          <Box
            w={96}
            h={40}
            style={{
              borderRadius: "var(--mantine-radius-md)",
              border: "1.5px solid var(--mantine-primary-color-filled)",
              boxShadow: "var(--graffiti-shadow-glow)",
            }}
          />
        </Variant>
      </Entry>

      <Entry
        name="Section spacing"
        from="@graffiti/ui/Sections"
        imports={`import { Sections } from "@graffiti/ui/Sections"`}
        purpose="The layout holding parts owns the space between them, so a part placed anywhere gets the same rhythm: --graffiti-section-gap (20px) between parts, and --graffiti-section-heading-gap (10px) from a heading to its content. ToolHomePage, EntityPage, Section, and HomeSection read them; a page laid out without those puts its parts in Sections, and a card body in a Stack with the same gaps. A component’s root has no outer margin."
        insteadOf={`a margin on a component’s root or under a heading, or mt and mb inside a Stack`}
      >
        <Variant label="Two sections: 20px between, 10px under each heading">
          <Sections>
            <Section title="Team">
              <Text size="sm">Example Team</Text>
            </Section>
            <Section title="Wiki">
              <Text size="sm">Example wiki page</Text>
            </Section>
          </Sections>
        </Variant>
        <Variant label="A card body: the same gaps, from a Stack">
          <Paper withBorder radius="lg" p="md" w="100%">
            <Stack gap="var(--graffiti-section-gap)">
              <Stack gap="var(--graffiti-section-heading-gap)">
                <Text size="sm" fw={500}>
                  Steps
                </Text>
                <Text size="sm">Open the example page and pick a team.</Text>
              </Stack>
              <Stack gap="var(--graffiti-section-heading-gap)">
                <Text size="sm" fw={500}>
                  Notes
                </Text>
                <Text size="sm">Changes show for everyone on the team.</Text>
              </Stack>
            </Stack>
          </Paper>
        </Variant>
      </Entry>

      <Entry
        name="Card padding"
        from="@graffiti/ui/theme"
        imports="padding: var(--graffiti-card-padding)"
        purpose="Content inside a card sits --graffiti-card-padding (14px) from its edge, and a row’s content sits the same distance from the card’s side, with --graffiti-row-padding (10px over and under, 14px at the sides) as a row’s whole padding. So a padded card and a list of rows beside it line up on one edge. Tile, ListRow, EmptyNote, settings rows, and the homepage’s panels (HomeSection) read them. The Compact density setting tightens these tokens and the section gaps together, so anything reading them follows it."
        insteadOf="a padding picked for one card or row, like 12px 16px"
      >
        <Variant label="A padded card over a list of rows: one edge">
          <Stack gap="var(--graffiti-section-heading-gap)" w="100%">
            <Paper withBorder radius="lg" p="var(--graffiti-card-padding)">
              <Text size="sm">Example Team</Text>
            </Paper>
            <RowList bordered>
              <ListRow title="Example wiki page" summary="Edited by Namey McFakerson" />
              <ListRow title="Another example page" summary="Commented on" />
            </RowList>
          </Stack>
        </Variant>
        <Variant label="Compact, as the Density setting draws it (data-graffiti-density)">
          <Stack gap="var(--graffiti-section-heading-gap)" w="100%" data-graffiti-density="compact">
            <Paper withBorder radius="lg" p="var(--graffiti-card-padding)">
              <Text size="sm">Example Team</Text>
            </Paper>
            <RowList bordered>
              <ListRow title="Example wiki page" summary="Edited by Namey McFakerson" />
              <ListRow title="Another example page" summary="Commented on" />
            </RowList>
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="Divider"
        from="@mantine/core"
        purpose="A hairline between parts of one card or toolbar. Between sections of a page, use the section gap instead. The theme leaves it as Mantine draws it."
        props={[
          ["orientation", "vertical, between groups of a toolbar"],
          ["mx", "4, beside toolbar buttons"],
        ]}
      >
        <Variant label="Between parts of a card">
          <Paper withBorder radius="lg" p="sm" w="100%">
            <Stack gap="xs">
              <Text size="sm" fw={500}>
                Namey McFakerson
              </Text>
              <Divider />
              <Text size="xs" c="dimmed">
                Example Team
              </Text>
            </Stack>
          </Paper>
        </Variant>
        <Variant label="Between toolbar groups">
          <Group gap={2} wrap="nowrap">
            <ActionIcon variant="subtle" color="gray" aria-label="Bold">
              <TextBIcon size={16} />
            </ActionIcon>
            <ActionIcon variant="subtle" color="gray" aria-label="Italic">
              <TextItalicIcon size={16} />
            </ActionIcon>
            <Divider orientation="vertical" mx={4} />
            <ActionIcon variant="subtle" color="gray" aria-label="Link">
              <LinkSimpleIcon size={16} />
            </ActionIcon>
          </Group>
        </Variant>
      </Entry>
    </Stack>
  );
}
