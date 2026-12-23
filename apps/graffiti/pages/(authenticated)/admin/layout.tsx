import { SettingsFrame } from "@graffiti/shell/layouts/SettingsFrame.tsx";
import { AppLink } from "@graffiti/ui/AppLink";
import { SettingsLayout } from "@graffiti/ui/SettingsLayout";
import type { SettingsNavLink } from "@graffiti/ui/SettingsLayout";
import {
  ChartBarIcon,
  ChartLineIcon,
  ChatCenteredTextIcon,
  FilesIcon,
  GearSixIcon,
  TrophyIcon,
  UsersIcon,
  UsersThreeIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <SettingsFrame title="Admin">
      <SettingsLayout sections={[]} links={PAGES} linkComponent={AppLink}>
        {children}
      </SettingsLayout>
    </SettingsFrame>
  );
}

const PAGES: ReadonlyArray<SettingsNavLink> = [
  { label: "Settings", href: "/admin/site-settings", icon: GearSixIcon, activeMatch: "prefix" },
  { label: "Documents", href: "/admin/documents", icon: FilesIcon, activeMatch: "prefix" },
  {
    label: "Unsealed",
    href: "/admin/unsealed-documents",
    icon: WarningIcon,
    activeMatch: "prefix",
  },
  { label: "Teams", href: "/admin/teams", icon: UsersThreeIcon, activeMatch: "prefix" },
  { label: "People", href: "/admin/users", icon: UsersIcon, activeMatch: "prefix" },
  {
    label: "Feedback",
    href: "/admin/feedback",
    icon: ChatCenteredTextIcon,
    activeMatch: "prefix",
  },
  { label: "Stats", href: "/admin/stats", icon: ChartBarIcon, activeMatch: "prefix" },
  { label: "Team insights", href: "/admin/team-insights", icon: TrophyIcon, activeMatch: "prefix" },
  { label: "Team stats", href: "/admin/team-stats", icon: ChartLineIcon, activeMatch: "prefix" },
];
