import {
  getAdminNavGroups,
  findActiveSettingsNav,
  getSettingsNavCrumbs,
} from "@graffiti/shared/utils/settings-nav.ts";
import { VisuallyHidden } from "@mantine/core";
import { useRouter } from "@void/react";
import type { ReactNode } from "react";

import { SettingsLayout } from "~/components/general/settings-layout";
import { SettingsScopeBreadcrumb } from "~/components/general/settings-scope-breadcrumb";
import {
  SettingsSidebarMobile,
  SettingsSidebarMobileHeading,
} from "~/components/general/settings-sidebar-mobile";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { path: pathname } = useRouter();

  const navGroups = getAdminNavGroups();

  const activeNav = findActiveSettingsNav(navGroups, pathname);

  const activeItem = activeNav?.item ?? null;

  const crumbs = getSettingsNavCrumbs(activeNav).map((label) => label);

  return (
    <SettingsLayout
      width="wide"
      // The rule form's sticky panel sizes itself to the pane with `cqh`.
      isSizeContainer
      data-testid="admin-sidebar"
      groups={navGroups.map((group) => ({
        heading: group.label ? group.label : null,
        items: group.items,
        scope: group.scope,
      }))}
      activeItem={activeItem}
      mobileSidebar={
        <SettingsSidebarMobile
          data-testid="admin-sidebar-mobile"
          heading={<SettingsSidebarMobileHeading>Admin Panel</SettingsSidebarMobileHeading>}
          groups={navGroups}
          activeItem={activeItem}
        />
      }
    >
      {/* Page titles are `SettingsHeader` h2s, so the panel name is the h1 for screen readers. */}
      <VisuallyHidden component="h1">Admin Panel</VisuallyHidden>

      <SettingsScopeBreadcrumb
        scope="admin"
        scopeName={activeNav?.group.label ? activeNav.group.label : "Admin"}
        crumbs={crumbs}
      />

      {children}
    </SettingsLayout>
  );
}
