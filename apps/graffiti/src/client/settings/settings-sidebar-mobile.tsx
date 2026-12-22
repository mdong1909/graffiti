import { findSettingsNavParent } from "@graffiti/shared/utils/settings-nav.ts";
import type { SettingsNavGroup, SettingsNavItem } from "@graffiti/shared/utils/settings-nav.ts";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { Box, Stack, Text } from "@mantine/core";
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

  /**
   * Rendered between the heading and the section picker, e.g. switchers.
   */
  children?: ReactNode;
  "data-testid"?: string;
};

export const SettingsSidebarMobile = ({
  heading,
  groups,
  activeItem,
  children,
  "data-testid": testId,
}: SettingsSidebarMobileProps) => {
  // The heading may be a full-bleed tab row (its bottom border acts as a full-width divider); the
  // sections under it are inset to line up with the content pane's own inset, and the bottom
  // padding keeps the last control off the aside's bottom border.
  return (
    <Stack gap="sm" pb="md" data-testid={testId}>
      {heading}
      {children}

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

  return (
    <>
      <Text mb={4} fz={10} fw={700} c="dimmed" tt="uppercase" className={classes.label}>
        Jump to
      </Text>

      <Select
        value={isOnSubPage ? pathname : activeItem?.path}
        onValueChange={(value) => {
          void router.visit(toHref(value));
        }}
      >
        <SelectTrigger data-testid="settings-mobile-section-trigger">
          <SelectValue placeholder="Select a section">
            {isOnSubPage
              ? getOptionLabel(
                  groups.flatMap((group) => group.items),
                  activeItem,
                )
              : undefined}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {groups.map((group, index) => (
            <SelectGroup key={group.label ?? index}>
              {group.label && (
                <SelectLabel className={classes.groupLabel}>{group.label}</SelectLabel>
              )}

              {group.items
                .filter((item) => !item.isSubNavParent)
                .map((item) => (
                  <SelectItem key={item.path} value={item.path}>
                    {getOptionLabel(group.items, item)}
                  </SelectItem>
                ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </>
  );
};
