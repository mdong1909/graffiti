import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { SettingsFrame } from "@graffiti/shell/layouts/SettingsFrame.tsx";
import { SettingsSwitch } from "@graffiti/shell/layouts/SettingsSwitch.tsx";
import { useShownUrl } from "@graffiti/shell/navigation.ts";
import { AppLink } from "@graffiti/ui/AppLink";
import { SettingsLayout } from "@graffiti/ui/SettingsLayout";
import type { SettingsNavItem } from "@graffiti/ui/SettingsLayout";
import {
  EnvelopeSimpleIcon,
  FileTextIcon,
  IdentificationCardIcon,
  LockSimpleIcon,
  SealCheckIcon,
  SignInIcon,
  UserIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import type { ReactNode } from "react";

import { useSession } from "~/client/auth/session";
import { toHref } from "~/client/url/href";

type SettingsPageProps = {
  /** A page opened from the settings, whose list leads back to their sections. */
  isSubpage?: boolean;
  children: ReactNode;
};

/** The person's own settings, and the pages opened from them, which keep the list beside them. */
export const YourSettingsPage = ({ isSubpage = false, children }: SettingsPageProps) => {
  const { team } = useSession();

  const canManageTeam = team !== null && hasPermission(team.access, "estate.manage");

  return (
    <SettingsFrame title="Your settings">
      <SettingsLayout
        top={canManageTeam && <SettingsPageSwitch />}
        sections={isSubpage ? LINKED_YOUR_SECTIONS : YOUR_SECTIONS}
        linkComponent={AppLink}
      >
        {children}
      </SettingsLayout>
    </SettingsFrame>
  );
};

/** The team's settings, all on one page. Only admins get here. */
export const TeamSettingsPage = ({ children }: Pick<SettingsPageProps, "children">) => (
  <SettingsFrame title="Team settings">
    <SettingsLayout top={<SettingsPageSwitch />} sections={TEAM_SECTIONS} linkComponent={AppLink}>
      {children}
    </SettingsLayout>
  </SettingsFrame>
);

const SettingsPageSwitch = () => {
  const router = useRouter();
  const { pathname } = useShownUrl();

  return (
    <SettingsSwitch
      value={pathname.startsWith(TEAM_SETTINGS_PATH) ? "team" : "you"}
      onChange={(scope) =>
        void router.visit(toHref(scope === "team" ? TEAM_SETTINGS_PATH : YOUR_SETTINGS_PATH))
      }
    />
  );
};

const YOUR_SETTINGS_PATH = "/settings";

const TEAM_SETTINGS_PATH = "/settings/team";

const YOUR_SECTIONS: ReadonlyArray<SettingsNavItem> = [
  { id: "profile", label: "Profile", icon: UserIcon },
  { id: "security", label: "Security", icon: LockSimpleIcon },
  { id: "access", label: "Signed in", icon: SignInIcon },
];

const LINKED_YOUR_SECTIONS = YOUR_SECTIONS.map((section) => ({
  ...section,
  href: `${YOUR_SETTINGS_PATH}#${section.id}`,
}));

const TEAM_SECTIONS: ReadonlyArray<SettingsNavItem> = [
  { id: "general", label: "General", icon: IdentificationCardIcon },
  { id: "documents", label: "Documents", icon: FileTextIcon },
  { id: "email", label: "Email", icon: EnvelopeSimpleIcon },
  { id: "certificates", label: "Certificates", icon: SealCheckIcon },
  { id: "members", label: "Members", icon: UsersIcon },
];
