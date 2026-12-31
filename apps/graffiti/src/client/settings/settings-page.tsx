import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess, Permission } from "@graffiti/shared/constants/permissions.ts";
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
  ListChecksIcon,
  LockSimpleIcon,
  MapTrifoldIcon,
  SealCheckIcon,
  SignInIcon,
  SparkleIcon,
  TagIcon,
  UserIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import type { ReactNode } from "react";

import { useSession } from "~/client/auth/session";
import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";
import { canOpenEstateSettings, ESTATE_SETTINGS_PATH } from "~/shared/estate-settings";

type SettingsPageProps = {
  /** A page opened from the settings, whose list leads back to their sections. */
  isSubpage?: boolean;
  children: ReactNode;
};

/** The person's own settings, and the pages opened from them, which keep the list beside them. */
export const YourSettingsPage = ({ isSubpage = false, children }: SettingsPageProps) => {
  const { team } = useSession();

  const canConnectAi = team !== null && hasPermission(team.access, "ai.connect");
  const sections = YOUR_SECTIONS.filter(({ id }) => id !== AI_APPS_SECTION || canConnectAi);

  const canOpenEstate = team !== null && canOpenEstateSettings(team.access);

  return (
    <SettingsFrame title="Your settings">
      <SettingsLayout
        top={canOpenEstate && <SettingsPageSwitch />}
        sections={
          isSubpage
            ? sections.map((section) => ({
                ...section,
                href: `${YOUR_SETTINGS_PATH}#${section.id}`,
              }))
            : sections
        }
        linkComponent={AppLink}
      >
        {children}
      </SettingsLayout>
    </SettingsFrame>
  );
};

/** The estate's settings, all on one page. The list has only the sections the person may change. */
export const EstateSettingsPage = ({ isSubpage = false, children }: SettingsPageProps) => {
  const { access } = useCurrentTeam();

  const sections = ESTATE_SECTIONS.filter(({ permission }) => hasPermission(access, permission));

  return (
    <SettingsFrame title="Estate settings">
      <SettingsLayout
        top={<SettingsPageSwitch note={getEstateNote(access)} />}
        sections={sections.map(({ permission: _, ...section }) =>
          isSubpage ? { ...section, href: `${ESTATE_SETTINGS_PATH}#${section.id}` } : section,
        )}
        linkComponent={AppLink}
      >
        {children}
      </SettingsLayout>
    </SettingsFrame>
  );
};

const SettingsPageSwitch = ({ note }: { note?: string }) => {
  const router = useRouter();
  const { pathname } = useShownUrl();

  return (
    <SettingsSwitch
      note={note}
      value={pathname.startsWith(ESTATE_SETTINGS_PATH) ? "team" : "you"}
      onChange={(scope) =>
        void router.visit(toHref(scope === "team" ? ESTATE_SETTINGS_PATH : YOUR_SETTINGS_PATH))
      }
    />
  );
};

const YOUR_SETTINGS_PATH = "/settings";

const getEstateNote = (access: MemberAccess) => {
  if (!hasPermission(access, "files.manage")) {
    return "Only admins can open these.";
  }

  return hasPermission(access, "estate.manage")
    ? "Only admins can open these, apart from Tags."
    : "Only admins can open the rest.";
};

const AI_APPS_SECTION = "ai-apps";

const YOUR_SECTIONS: ReadonlyArray<SettingsNavItem> = [
  { id: "profile", label: "Profile", icon: UserIcon },
  { id: "security", label: "Security", icon: LockSimpleIcon },
  { id: "access", label: "Signed in", icon: SignInIcon },
  { id: AI_APPS_SECTION, label: "AI apps", icon: SparkleIcon },
];

const ESTATE_SECTIONS: ReadonlyArray<SettingsNavItem & { permission: Permission }> = [
  { id: "general", label: "General", icon: IdentificationCardIcon, permission: "estate.manage" },
  { id: "members", label: "Members", icon: UsersIcon, permission: "estate.manage" },
  { id: "email", label: "Email", icon: EnvelopeSimpleIcon, permission: "estate.manage" },
  { id: "certificates", label: "Certificates", icon: SealCheckIcon, permission: "estate.manage" },
  { id: "documents", label: "Documents", icon: FileTextIcon, permission: "estate.manage" },
  { id: "issues", label: "Issues", icon: ListChecksIcon, permission: "estate.manage" },
  { id: "ai-access", label: "AI access", icon: SparkleIcon, permission: "estate.manage" },
  { id: "map", label: "Map", icon: MapTrifoldIcon, permission: "map.manage" },
  { id: "categories", label: "Tags", icon: TagIcon, permission: "files.manage" },
];
