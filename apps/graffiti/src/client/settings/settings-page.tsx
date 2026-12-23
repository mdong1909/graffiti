import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { SettingsFrame } from "@graffiti/shell/layouts/SettingsFrame.tsx";
import { AppLink } from "@graffiti/ui/AppLink";
import { SettingsLayout } from "@graffiti/ui/SettingsLayout";
import type { SettingsNavItem, SettingsNavLink } from "@graffiti/ui/SettingsLayout";
import {
  BellIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  IdentificationCardIcon,
  LockSimpleIcon,
  SealCheckIcon,
  SignInIcon,
  UserIcon,
  UsersIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { useSession } from "~/client/auth/session";

type PageProps = {
  children: ReactNode;
};

/** The person's own settings, and the pages opened from them, which keep the list beside them. */
export const YourSettingsPage = ({
  isSubpage = false,
  children,
}: PageProps & { isSubpage?: boolean }) => {
  const { team } = useSession();

  const canManageTeam = team !== null && hasPermission(team.currentTeamRole, "estate.manage");

  return (
    <SettingsFrame title="Your settings">
      <SettingsLayout
        sections={
          isSubpage
            ? YOUR_SECTIONS.map((section) => ({
                ...section,
                href: `/settings#${section.id}`,
              }))
            : YOUR_SECTIONS
        }
        links={canManageTeam ? TEAM_LINKS : undefined}
        linkComponent={AppLink}
      >
        {children}
      </SettingsLayout>
    </SettingsFrame>
  );
};

export const TeamSettingsPage = ({ children }: PageProps) => (
  <SettingsFrame title="Team settings">
    <SettingsLayout sections={TEAM_SECTIONS} links={YOUR_LINKS} linkComponent={AppLink}>
      {children}
    </SettingsLayout>
  </SettingsFrame>
);

const YOUR_SECTIONS: ReadonlyArray<SettingsNavItem> = [
  { id: "profile", label: "Profile", icon: UserIcon },
  { id: "teams", label: "Teams", icon: UsersThreeIcon },
  { id: "security", label: "Security", icon: LockSimpleIcon },
  { id: "access", label: "Signed in", icon: SignInIcon },
];

const TEAM_SECTIONS: ReadonlyArray<SettingsNavItem> = [
  { id: "general", label: "General", icon: IdentificationCardIcon },
  { id: "documents", label: "Documents", icon: FileTextIcon },
  { id: "email", label: "Email", icon: EnvelopeSimpleIcon },
  { id: "reminders", label: "Reminders", icon: BellIcon },
  { id: "certificates", label: "Certificates", icon: SealCheckIcon },
  { id: "members", label: "Members", icon: UsersIcon },
];

const TEAM_LINKS: ReadonlyArray<SettingsNavLink> = [
  { label: "Team settings", href: "/settings/team", icon: UsersThreeIcon },
];

const YOUR_LINKS: ReadonlyArray<SettingsNavLink> = [
  { label: "Your settings", href: "/settings", icon: UserIcon },
];
