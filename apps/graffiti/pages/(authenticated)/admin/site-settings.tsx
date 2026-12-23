import {
  SITE_SETTINGS_BANNER_ID,
  ZSiteSettingsBannerSchema,
} from "@graffiti/shared/site-settings/schemas/banner.ts";
import {
  SITE_SETTINGS_EMAIL_BLOCKLIST_ID,
  ZSiteSettingsEmailBlocklistSchema,
} from "@graffiti/shared/site-settings/schemas/email-blocklist.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { EnvelopeSimpleIcon, MegaphoneIcon } from "@phosphor-icons/react";

import { BannerRows, BlocklistRow } from "~/client/admin/site-settings-rows";

import type { Props } from "./site-settings.server";

export default function AdminSiteSettingsPage({ banner, emailBlocklist, changes }: Props) {
  const getChanged = (settingId: string) => {
    const change = changes.find(({ id }) => id === settingId);

    return change?.by ? `Changed by ${change.by} on ${formatDate(change.at)}.` : undefined;
  };

  return (
    <Sections>
      <Section title="Site banner" icon={MegaphoneIcon} card>
        <BannerRows banner={banner ?? NO_BANNER} changed={getChanged(SITE_SETTINGS_BANNER_ID)} />
      </Section>

      <Section title="New accounts" icon={EnvelopeSimpleIcon} card>
        <BlocklistRow
          blocklist={emailBlocklist ?? NO_BLOCKLIST}
          changed={getChanged(SITE_SETTINGS_EMAIL_BLOCKLIST_ID)}
        />
      </Section>
    </Sections>
  );
}

const NO_BANNER = ZSiteSettingsBannerSchema.parse({
  id: SITE_SETTINGS_BANNER_ID,
  enabled: false,
});

const NO_BLOCKLIST = ZSiteSettingsEmailBlocklistSchema.parse({
  id: SITE_SETTINGS_EMAIL_BLOCKLIST_ID,
  enabled: false,
});
