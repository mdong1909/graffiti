import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";

import { SettingsSecurityActivityTable } from "../../../../../src/client/account/settings-security-activity-table";
import { AppFatePage } from "../../../../../src/client/fate/app-fate-page";
import { SettingsHeader } from "../../../../../src/client/settings/settings-header";
import { YourSettingsPage } from "../../../../../src/client/settings/settings-page";
import type { Props } from "./index.server";

export default function SettingsSecurityActivity({ userId, ...page }: Props) {
  return (
    <YourSettingsPage isSubpage>
      <div>
        <SettingsHeader
          hideDivider
          title="Security activity"
          subtitle="View all security activity related to your account."
        />

        <Sections>
          <Section>
            <AppFatePage {...page} record={userId}>
              {(mode) => <SettingsSecurityActivityTable mode={mode} />}
            </AppFatePage>
          </Section>
        </Sections>
      </div>
    </YourSettingsPage>
  );
}
