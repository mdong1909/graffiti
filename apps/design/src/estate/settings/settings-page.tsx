import { SettingsFrame } from "@graffiti/shell/layouts/SettingsFrame.tsx";
import { SettingsLayout } from "@graffiti/ui/SettingsLayout";
import type { SettingsNavItem } from "@graffiti/ui/SettingsLayout";
import { Box } from "@mantine/core";
import type { ReactNode } from "react";

type SettingsPageProps = {
  title: string;
  sections: ReadonlyArray<SettingsNavItem>;
  children: ReactNode;
};

/** One page of sections, with the list of them beside it. */
export const SettingsPage = ({ title, sections, children }: SettingsPageProps) => (
  <Box py="lg">
    <SettingsFrame title={title}>
      <SettingsLayout sections={sections}>{children}</SettingsLayout>
    </SettingsFrame>
  </Box>
);
