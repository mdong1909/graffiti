import type { SanitizeBrandingCssWarning } from '@graffiti/lib/utils/sanitize-branding-css';
import { Alert, AlertDescription, AlertTitle } from '@graffiti/ui/primitives/alert';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Box, Text } from '@mantine/core';
import { useState } from 'react';
import type { FatePageMode } from 'void-fate/react';

import { AppFatePage } from '~/client/fate/app-fate-page';
import { postAppRoute } from '~/client/post-app-route';
import { useTeamSettings, useUpdateTeamSettings } from '~/client/team/use-team-settings';
import { BrandingPreferencesForm } from '~/components/forms/branding-preferences-form';
import type { TBrandingPreferencesFormSchema } from '~/components/forms/branding-preferences-form';
import { SettingsHeader } from '~/components/general/settings-header';
import { useCurrentTeam } from '~/providers/team';
import classes from '~/components/pages/team/team-settings.module.css';

import type { Props } from './index.server';

export default function TeamsSettingsPage({ teamUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={teamUrl}>
      {(mode) => <PageContent teamUrl={teamUrl} mode={mode} />}
    </AppFatePage>
  );
}

const PageContent = ({ teamUrl, mode }: { teamUrl: string; mode: FatePageMode }) => {
  const team = useCurrentTeam();

  const { toast } = useToast();

  const [cssWarnings, setCssWarnings] = useState<Array<SanitizeBrandingCssWarning>>([]);

  const teamSettings = useTeamSettings(teamUrl, mode);

  const updateTeamSettings = useUpdateTeamSettings();

  const onBrandingPreferencesFormSubmit = async (data: TBrandingPreferencesFormSchema) => {
    try {
      const { brandingEnabled, brandingLogo, brandingUrl, brandingCompanyDetails, brandingColors, brandingCss } = data;

      // Upload (or clear) the logo through the dedicated, server-validated route.
      if (brandingLogo instanceof File || brandingLogo === null) {
        const formData = new FormData();

        formData.append('teamId', String(team.id));

        if (brandingLogo instanceof File) {
          formData.append('brandingLogo', brandingLogo);
        }

        await postAppRoute('/api/branding/logo/team/upload', formData);
      }

      const result = await updateTeamSettings({
        teamId: team.id,
        data: {
          brandingEnabled,
          brandingUrl: brandingUrl ?? '',
          brandingCompanyDetails: brandingCompanyDetails ?? '',
          brandingColors,
          brandingCss,
        },
      });

      // The answer carries the persisted settings, so the form re-syncs with the sanitised CSS.
      const warnings = readCssWarnings(result.cssWarnings);
      setCssWarnings(warnings);

      if (warnings.length > 0) {
        toast({
          title: 'Branding preferences updated with warnings',
          description:
            warnings.length === 1
              ? `${warnings.length} CSS rule was dropped during sanitisation.`
              : `${warnings.length} CSS rules were dropped during sanitisation.`,
          duration: 8000,
        });
      } else {
        toast({
          title: 'Branding preferences updated',
          description: 'Your branding preferences have been updated',
        });
      }
    } catch (error) {
      toast({
        title: 'Something went wrong',
        description: 'We were unable to update your branding preferences at this time, please try again later',
        variant: 'destructive',
      });

      // Rethrow so the form knows the save failed and keeps the unsaved changes.
      throw error;
    }
  };

  if (!teamSettings) {
    return null;
  }

  return (
    <div>
      <SettingsHeader title="Branding Preferences" subtitle="Here you can set preferences and defaults for branding." />

      <section>
        <BrandingPreferencesForm
          hasAdvancedBranding
          settings={teamSettings}
          onFormSubmit={onBrandingPreferencesFormSubmit}
        />

        {cssWarnings.length > 0 && (
          <Box mt="lg">
            <Alert variant="warning">
              <AlertTitle>CSS rules were dropped during sanitisation</AlertTitle>

              <AlertDescription>
                <ul className={classes.bulletList}>
                  {cssWarnings.map((warning, index) => (
                    <li key={index}>
                      {warning.detail}
                      {warning.line !== undefined && <Text span c="dimmed" inherit>{` (line ${warning.line})`}</Text>}
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          </Box>
        )}
      </section>
    </div>
  );
};

const readCssWarnings = (cssWarnings: unknown): Array<SanitizeBrandingCssWarning> => {
  if (typeof cssWarnings !== 'string' || cssWarnings === '') {
    return [];
  }

  // oxlint-disable-next-line typescript/no-unsafe-assignment -- the server writes this text from the sanitiser's warnings.
  const warnings: Array<SanitizeBrandingCssWarning> = JSON.parse(cssWarnings);

  return warnings;
};
