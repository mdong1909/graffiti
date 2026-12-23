import { findSettingsNavParent } from "@graffiti/shared/utils/settings-nav.ts";
import type { SettingsNavGroup, SettingsNavItem } from "@graffiti/shared/utils/settings-nav.ts";
import { Box, Stack, Text, Select } from "@mantine/core";
import { useRouter } from "@void/react";
import type { ReactNode } from "react";

import { toHref } from "~/client/url/href";

import classes from "./settings-sidebar-mobile.module.css";

export type SettingsSidebarMobileProps = {
  heading: ReactNode;
  groups: Array<SettingsNavGroup>;

  /**
   * The item for the current page, from `findActiveSettingsNav`.
   */
  activeItem: SettingsNavItem | null;
  "data-testid"?: string;
};

export const SettingsSidebarMobile = ({
  heading,
  groups,
  activeItem,
  "data-testid": testId,
}: SettingsSidebarMobileProps) => {
  // The heading may be a full-bleed tab row (its bottom border acts as a full-width divider); the
  // sections under it are inset to line up with the content pane's own inset, and the bottom
  // padding keeps the last control off the aside's bottom border.
  return (
    <Stack gap="sm" pb="md" data-testid={testId}>
      {heading}

      <Box px="md">
        <SettingsNavJumpSelect groups={groups} activeItem={activeItem} />
      </Box>
    </Stack>
  );
};

export type SettingsSidebarMobileHeadingProps = {
  children: ReactNode;
};

export const SettingsSidebarMobileHeading = ({ children }: SettingsSidebarMobileHeadingProps) => {
  return (
    <Text
      px="md"
      py="xs"
      ta="center"
      size="xs"
      fw={700}
      c="dimmed"
      tt="uppercase"
      className={classes.label}
    >
      {children}
    </Text>
  );
};

type SettingsNavJumpSelectProps = {
  groups: Array<SettingsNavGroup>;
  activeItem: SettingsNavItem | null;
};

const getOptionLabel = (items: Array<SettingsNavItem>, item: SettingsNavItem) => {
  const parent = findSettingsNavParent(items, item);

  return parent ? `${parent.label} › ${item.label}` : item.label;
};

const SettingsNavJumpSelect = ({ groups, activeItem }: SettingsNavJumpSelectProps) => {
  const router = useRouter();
  const pathname = router.path;

  // On a page under a section (e.g. `/admin/users/42`), selecting the section's own path would make
  // picking it again a no-op, leaving no way back to its list on mobile. Selecting the current path
  // instead keeps the section a real choice, and the trigger shows its label as children.
  const isOnSubPage = activeItem !== null && activeItem.path !== pathname;

  const sections = groups.map((group) => ({
    group: group.label ?? "",
    items: group.items
      .filter((item) => !item.isSubNavParent)
      .map((item) => ({ value: item.path, label: getOptionLabel(group.items, item) })),
  }));

  return (
    <>
      <Text mb={4} fz={10} fw={700} c="dimmed" tt="uppercase" className={classes.label}>
        Jump to
      </Text>

      <Select
        aria-label="Jump to"
        placeholder="Select a section"
        data-testid="settings-mobile-section-trigger"
        allowDeselect={false}
        value={isOnSubPage ? pathname : (activeItem?.path ?? null)}
        data={
          isOnSubPage
            ? [
                {
                  value: pathname,
                  label: getOptionLabel(
                    groups.flatMap((group) => group.items),
                    activeItem,
                  ),
                },
                ...sections,
              ]
            : sections
        }
        onChange={(value) => {
          if (value !== null) {
            void router.visit(toHref(value));
          }
        }}
      />
    </>
  );
};
