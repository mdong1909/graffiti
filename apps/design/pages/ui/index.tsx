import { Mark } from "@graffiti/ui/Mark";
import { Section } from "@graffiti/ui/Section";
import { SimpleGrid, Stack, Text } from "@mantine/core";
import { Link } from "@void/react";

import { SectionHeader } from "../../src/reference/Reference";
import { GROUP_ICONS, SECTION_ICONS } from "../../src/reference/sections/icons";
import { SECTION_GROUPS, sectionHref } from "../../src/reference/sections/list";

import classes from "../../src/reference/playground.module.css";

/** How many of a section's components its card names before "+N". */
const NAMED = 3;

/** The design language's index: every section under its group, each with its mark and first components. */
export default function PlaygroundIndex() {
  return (
    <Stack gap="xl">
      <SectionHeader
        title="Design language"
        description="Graffiti’s shared components in each of their states."
      />
      {SECTION_GROUPS.map((group) => {
        return (
          <Section key={group.group} title={group.group} icon={GROUP_ICONS[group.group]}>
            <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="sm">
              {group.items.map((section) => {
                const SectionIcon = SECTION_ICONS[section.id];
                const rest = section.entries.length - NAMED;
                return (
                  <Link
                    key={section.id}
                    href={sectionHref(section.id)}
                    className={classes.sectionCard}
                  >
                    <Mark color="gray" icon={SectionIcon} />
                    <Stack gap={0} miw={0}>
                      <Text size="sm" fw={500} truncate>
                        {section.label}
                      </Text>
                      <Text size="xs" c="dimmed" truncate>
                        {section.entries.slice(0, NAMED).join(", ")}
                        {rest > 0 ? `, +${rest}` : ""}
                      </Text>
                    </Stack>
                  </Link>
                );
              })}
            </SimpleGrid>
          </Section>
        );
      })}
    </Stack>
  );
}
