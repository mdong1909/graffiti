import { numberFormats } from "@graffiti/shared/format/format.js";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Group, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useDeferredValue, useState } from "react";
import type { ReactElement } from "react";

import { formatIconCode } from "../../shared/icon-code.ts";
import type { PickedIconSet } from "../../shared/icon-code.ts";
import { MARK_ICONS } from "../emoji/emojiData.ts";
import { useUnavailableServices } from "../services/useUnavailableServices.ts";
import { PickedIcon } from "./PickedIcon.tsx";

/** How many of a group show before View all, so a long group doesn't push the rest down. */
const SHOWN = 48;

type CatalogIcon = { set: PickedIconSet; name: string; label: string; terms: string };
type CatalogGroup = { id: string; label: string; icons: ReadonlyArray<CatalogIcon> };

/**
 * Every icon a person can pick, as the emoji picker offers them: the services', the company's
 * products' (at Cloudflare), and VoidZero's, each with its name and code. Search reads names and
 * codes. For Graffiti UI.
 */
export function IconCatalog(): ReactElement {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const q = useDeferredValue(query.trim().toLowerCase());
  const numbers = numberFormats(useTimeClock().region);
  const groups = useCatalogGroups()
    .map((group) => ({
      ...group,
      icons: q ? group.icons.filter((icon) => icon.terms.includes(q)) : group.icons,
    }))
    .filter((group) => group.icons.length > 0);
  return (
    <Stack gap={16}>
      <TextInput
        size="sm"
        placeholder="Search icons"
        aria-label="Search icons"
        leftSection={<MagnifyingGlassIcon size={14} />}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      {groups.map((group) => {
        const all = expanded.has(group.id);
        const shown = all ? group.icons : group.icons.slice(0, SHOWN);
        return (
          <Stack key={group.id} gap={6}>
            <Text fz="sm" fw={600}>
              {group.label}
            </Text>
            <SimpleGrid cols={{ base: 4, sm: 8 }} spacing={4}>
              {shown.map((icon) => (
                <CatalogTile key={`${icon.set}-${icon.name}`} icon={icon} />
              ))}
            </SimpleGrid>
            {shown.length < group.icons.length && (
              <Group>
                <Button
                  size="xs"
                  variant="subtle"
                  onClick={() => setExpanded((open) => new Set([...open, group.id]))}
                >
                  View all {numbers.number(group.icons.length)}
                </Button>
              </Group>
            )}
          </Stack>
        );
      })}
    </Stack>
  );
}

function CatalogTile({ icon }: { icon: CatalogIcon }): ReactElement {
  const code = formatIconCode({ set: icon.set, name: icon.name, color: null });
  return (
    <Stack
      gap={6}
      align="center"
      p={10}
      style={{ borderRadius: "var(--mantine-radius-md)", minWidth: 0 }}
    >
      <PickedIcon code={code} size={28} />
      <Text fz="xs" ta="center" lineClamp={1}>
        {icon.label}
      </Text>
      <Text fz={10} c="dimmed" ff="monospace" lineClamp={1} style={{ userSelect: "all" }}>
        {code}
      </Text>
    </Stack>
  );
}

/** The catalog's groups, each loaded on its own; a group shows once it has. */
function useCatalogGroups(): ReadonlyArray<CatalogGroup> {
  const unavailable = useUnavailableServices();
  const marks = MARK_ICONS.useValue()?.PICKABLE_MARKS;
  const groups: Array<CatalogGroup> = [];
  if (marks) {
    const markIcons = (list: typeof marks.brand) =>
      list.map((mark) => ({
        set: mark.set,
        name: mark.name,
        label: mark.label,
        terms: `${mark.label} ${mark.set}-${mark.name}`.toLowerCase(),
      }));
    groups.push({
      id: "services",
      label: "Services",
      icons: markIcons(marks.brand.filter((mark) => !unavailable.some((id) => id === mark.name))),
    });
  }
  return groups;
}
