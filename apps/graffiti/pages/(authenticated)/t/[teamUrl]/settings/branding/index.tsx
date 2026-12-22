import type { SanitizeBrandingCssWarning } from "@graffiti/lib/utils/sanitize-branding-css";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { Notice } from "@graffiti/ui/primitives/notice";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { Box, Group, Text } from "@mantine/core";
import { useState } from "react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "~/client/fate/app-fate-page";
import { postAppRoute } from "~/client/post-app-route";
import { useTeamSettings, useUpdateTeamSettings } from "~/client/team/use-team-settings";
import { BrandingPreferencesForm } from "~/components/forms/branding-preferences-form";
import type { TBrandingPreferencesFormSchema } from "~/components/forms/branding-preferences-form";
import { SettingsHeader } from "~/components/general/settings-header";
import { useCurrentTeam } from "~/providers/team";

import type { Props } from "./index.server";

import classes from "~/components/pages/team/team-settings.module.css";

export default function TeamsSettingsPage({ teamUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={teamUrl}>
      {(mode) => <PageContent teamUrl={teamUrl} mode={mode} />}
    </AppFatePage>
  );
}

const PageContent = ({ teamUrl, mode }: { teamUrl: string; mode: FatePageMode }) => {
  const team = useCurrentTeam();

  const saved = useFlash(5000);

  const [saveError, setSaveError] = useState<string | null>(null);

  const [cssWarnings, setCssWarnings] = useState<Array<SanitizeBrandingCssWarning>>([]);

  const teamSettings = useTeamSettings(teamUrl, mode);

  const updateTeamSettings = useUpdateTeamSettings();

  const onBrandingPreferencesFormSubmit = async (data: TBrandingPreferencesFormSchema) => {
    try {
      setSaveError(null);

      const {
        brandingEnabled,
        brandingLogo,
        brandingUrl,
        brandingCompanyDetails,
        brandingColors,
        brandingCss,
      } = data;

      // Upload (or clear) the logo through the dedicated, server-validated route.
      if (brandingLogo instanceof File || brandingLogo === null) {
        const formData = new FormData();

        formData.append("teamId", String(team.id));

        if (brandingLogo instanceof File) {
          formData.append("brandingLogo", brandingLogo);
        }

        await postAppRoute("/api/branding/logo/team/upload", formData);
      }

      const result = await updateTeamSettings({
        teamId: team.id,
        data: {
          brandingEnabled,
          brandingUrl: brandingUrl ?? "",
          brandingCompanyDetails: brandingCompanyDetails ?? "",
          brandingColors,
          brandingCss,
        },
      });

      // The answer carries the persisted settings, so the form re-syncs with the sanitised CSS.
      const warnings = readCssWarnings(result.cssWarnings);
      setCssWarnings(warnings);
      saved.flash();
    } catch (error) {
      setSaveError(
        "We were unable to update your branding preferences at this time, please try again later",
      );

      // Rethrow so the form knows the save failed and keeps the unsaved changes.
      throw error;
    }
  };

  if (!teamSettings) {
    return null;
  }

  return (
    <div>
      <SettingsHeader
        title="Branding Preferences"
        subtitle="Here you can set preferences and defaults for branding."
      />

      <BrandingPreferencesForm
        hasAdvancedBranding
        settings={teamSettings}
        onFormSubmit={onBrandingPreferencesFormSubmit}
      />

      <Group justify="flex-end" mt="sm">
        <ControlNote tone={saveError ? "error" : "positive"}>
          {saveError ?? (saved.isOn && "Your branding preferences have been updated")}
        </ControlNote>
      </Group>

      {cssWarnings.length > 0 && (
        <Box mt="lg">
          <Notice tone="warning" title="CSS rules were dropped during sanitisation">
            <ul className={classes.bulletList}>
              {cssWarnings.map((warning, index) => (
                <li key={index}>
                  {warning.detail}
                  {warning.line !== undefined && (
                    <Text span c="dimmed" inherit>{` (line ${warning.line})`}</Text>
                  )}
                </li>
              ))}
            </ul>
          </Notice>
        </Box>
      )}
    </div>
  );
};

const readCssWarnings = (cssWarnings: unknown): Array<SanitizeBrandingCssWarning> => {
  if (typeof cssWarnings !== "string" || cssWarnings === "") {
    return [];
  }

  // oxlint-disable-next-line typescript/no-unsafe-assignment -- the server writes this text from the sanitiser's warnings.
  const warnings: Array<SanitizeBrandingCssWarning> = JSON.parse(cssWarnings);

  return warnings;
};
