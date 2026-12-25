import { SettingsFrame } from "@graffiti/shell/layouts/SettingsFrame.tsx";
import { SettingsSwitch } from "@graffiti/shell/layouts/SettingsSwitch.tsx";
import type { SettingsScope } from "@graffiti/shell/layouts/SettingsSwitch.tsx";
import { AppLink } from "@graffiti/ui/AppLink";
import { SettingsLayout } from "@graffiti/ui/SettingsLayout";
import type { SettingsNavItem } from "@graffiti/ui/SettingsLayout";
import { Box } from "@mantine/core";
import { useRouter } from "@void/react";
import type { ReactNode } from "react";

type SettingsPageProps = {
  title: string;
  scope: SettingsScope;
  sections: ReadonlyArray<SettingsNavItem>;
  children: ReactNode;
};

/** One page of sections, with the list of them beside it, as an admin sees it. */
export const SettingsPage = ({ title, scope, sections, children }: SettingsPageProps) => (
  <Box py="lg">
    <SettingsFrame title={title}>
      <SettingsLayout
        top={<SettingsPageSwitch scope={scope} />}
        sections={sections}
        linkComponent={AppLink}
      >
        {children}
      </SettingsLayout>
    </SettingsFrame>
  </Box>
);

/** Goes between the sketches of the two pages. */
const SettingsPageSwitch = ({ scope }: { scope: SettingsScope }) => {
  const router = useRouter();

  return (
    <SettingsSwitch
      value={scope}
      onChange={(next) => void router.visit(SCOPE_PATHS[next])}
      note="Only admins can open these, apart from Categories."
    />
  );
};

const SCOPE_PATHS = {
  you: "/tools/settings/your-settings",
  team: "/tools/settings/team-settings",
} as const;
