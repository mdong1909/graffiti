import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";

import { AiReadsTable } from "../../../../../src/client/ai-access/ai-reads-table";
import { AppFatePage } from "../../../../../src/client/fate/app-fate-page";
import { SettingsHeader } from "../../../../../src/client/settings/settings-header";
import { EstateSettingsPage } from "../../../../../src/client/settings/settings-page";
import type { Props } from "./index.server";

export default function AiAppReads({ estateId, ...page }: Props) {
  return (
    <EstateSettingsPage isSubpage>
      <div>
        <SettingsHeader
          hideDivider
          title="What AI apps opened"
          subtitle="Everyone’s apps, for the last 90 days. The questions people asked aren’t kept."
        />

        <Sections>
          <Section>
            <AppFatePage {...page} record={estateId}>
              {(mode) => <AiReadsTable mode={mode} />}
            </AppFatePage>
          </Section>
        </Sections>
      </div>
    </EstateSettingsPage>
  );
}
