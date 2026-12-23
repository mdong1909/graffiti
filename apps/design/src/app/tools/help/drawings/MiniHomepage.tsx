import { tintText } from "@graffiti/shared/theme/color.ts";
import { ControlLabel } from "@graffiti/ui/ControlLabel";
import { SimpleGrid, Text } from "@mantine/core";
import { GearSixIcon, SlidersHorizontalIcon } from "@phosphor-icons/react";

import { HOME_PANEL_ROW_CHOICES } from "../../../shared/home-layout.ts";
import { MiniCard } from "./MiniCard.tsx";

import classes from "./drawings.module.css";

const PANELS = [
  { title: "Waiting on you", lines: 3 },
  { title: "Incidents", lines: 2, selected: true },
  { title: "News", lines: 3 },
  { title: "Your team", lines: 2 },
];

/**
 * The homepage drawn small, being customized: Customize homepage, four panels with the one in
 * hand ringed and its gear showing, and Rows, the controls customizing uses.
 */
export function MiniHomepage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, width: 220 }}>
      <div
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}
      >
        <Text size="xs" fw={600}>
          Homepage
        </Text>
        <ControlLabel icon={<SlidersHorizontalIcon size={12} />}>Customize homepage</ControlLabel>
      </div>
      <SimpleGrid cols={2} spacing={6}>
        {PANELS.map((panel) => (
          <MiniCard
            key={panel.title}
            title={panel.title}
            lines={panel.lines}
            selected={panel.selected}
            mark={panel.selected ? <GearSixIcon size={11} color={tintText("spruce")} /> : undefined}
          />
        ))}
      </SimpleGrid>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
        <Text size="xs" c="dimmed">
          Rows
        </Text>
        <div className={classes.segments}>
          {HOME_PANEL_ROW_CHOICES.map((rows) => (
            <span key={rows} className={classes.segment} data-selected={rows === 5 || undefined}>
              {rows}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
