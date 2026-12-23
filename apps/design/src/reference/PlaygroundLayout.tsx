import { ColorSchemeControl } from "@graffiti/shell/ColorSchemeControl.tsx";
import { Sidebar, SidebarGroupLabel, SidebarLink } from "@graffiti/shell/Sidebar.tsx";
import { Select, Stack } from "@mantine/core";
import { SquaresFourIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { Fragment } from "react";
import type { ReactNode } from "react";

import { SECTION_ICONS } from "./sections/icons.ts";
import { SECTION_GROUPS, sectionFor, sectionHref } from "./sections/list.ts";

import classes from "./playground.module.css";

/** The section `path` shows, from `/ui/<id>`, or `null` on the index. */
function activeSection(path: string) {
  const id = path.split("/")[2];
  return id ? sectionFor(id) : null;
}

/**
 * Graffiti UI's frame around every section: a sidebar drawn with the shell's own pieces, linking
 * to each section's page under its group's label, a switch between light and dark at its foot,
 * and the section itself. On phones, where the shell hides sidebars, it's a select at the top.
 */
export function PlaygroundLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const active = activeSection(router.path);
  const schemes = <ColorSchemeControl display="labels" aria-label="Color scheme" />;

  return (
    <div className={classes.layout}>
      <div className={classes.mobileBar}>
        <Stack gap="xs">
          <Select
            aria-label="Graffiti UI section"
            size="xs"
            placeholder="All sections"
            value={active?.id ?? null}
            onChange={(value) => {
              const section = value ? sectionFor(value) : null;
              if (section) {
                void router.visit(sectionHref(section.id));
              }
            }}
            data={SECTION_GROUPS.map((group) => ({
              group: group.group,
              items: group.items.map((section) => ({ value: section.id, label: section.label })),
            }))}
          />
          {schemes}
        </Stack>
      </div>

      <Sidebar
        expanded
        aria-label="Graffiti UI sections"
        className={classes.sidebar}
        bottom={<div className={classes.schemes}>{schemes}</div>}
      >
        <nav className={classes.sections}>
          <SidebarLink
            href="/ui"
            name="All sections"
            icon={SquaresFourIcon}
            expanded
            activeMatch="exact"
          />
          {SECTION_GROUPS.map((group) => (
            <Fragment key={group.group}>
              <SidebarGroupLabel expanded>{group.group}</SidebarGroupLabel>
              {group.items.map((section) => (
                <SidebarLink
                  key={section.id}
                  href={sectionHref(section.id)}
                  name={section.label}
                  icon={SECTION_ICONS[section.id]}
                  expanded
                />
              ))}
            </Fragment>
          ))}
        </nav>
      </Sidebar>

      <div className={classes.content}>{children}</div>
    </div>
  );
}
