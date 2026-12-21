import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import type { SanitizeBrandingCssWarning } from '@graffiti/lib/utils/sanitize-branding-css';
import { Alert, AlertDescription, AlertTitle } from '@graffiti/ui/primitives/alert';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Loader } from 'lucide-react';
import { useState } from 'react';

import { AppFatePage } from '~/client/fate/app-fate-page';
import { uploadOrganisationBrandingLogo } from '~/client/organisation/upload-organisation-branding-logo';
import {
  useOrganisationSettings,
  useUpdateOrganisationSettings,
} from '~/client/organisation/use-organisation-settings';
import { BrandingPreferencesForm } from '~/components/forms/branding-preferences-form';
import type { TBrandingPreferencesFormSchema } from '~/components/forms/branding-preferences-form';
import { SettingsHeader } from '~/components/general/settings-header';
import { useOptionalCurrentTeam } from '~/providers/team';

import type { Props } from './index.server';

export default function OrganisationSettingsBrandingPage({ orgUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={orgUrl}>
      {() => <OrganisationSettingsBrandingPageContent orgUrl={orgUrl} />}
    </AppFatePage>
  );
}

function OrganisationSettingsBrandingPageContent({ orgUrl }: { orgUrl: string }) {
  const organisation = useCurrentOrganisation();
  const team = useOptionalCurrentTeam();

  const { toast } = useToast();

  const [cssWarnings, setCssWarnings] = useState<Array<SanitizeBrandingCssWarning>>([]);

  const { settings, refetch: refetchOrganisation } = useOrganisationSettings(orgUrl);

  const updateOrganisationSettings = useUpdateOrganisationSettings();

  const onBrandingPreferencesFormSubmit = async (data: TBrandingPreferencesFormSchema) => {
    try {
      const { brandingEnabled, brandingLogo, brandingUrl, brandingCompanyDetails, brandingColors, brandingCss } = data;

      // Upload (or clear) the logo through the dedicated, server-validated route.
      if (brandingLogo instanceof File || brandingLogo === null) {
        await uploadOrganisationBrandingLogo(organisation.id, brandingLogo);
      }

      const result = await updateOrganisationSettings({
        organisationId: organisation.id,
        data: {
          brandingEnabled: brandingEnabled ?? undefined,
          brandingUrl,
          brandingCompanyDetails,
          brandingColors,
          brandingCss,
        },
      });

      // Refetch so the form re-syncs with the sanitised CSS that was
      // actually persisted (sanitiser may have dropped rules).
      await refetchOrganisation();

      const warnings = result.cssWarnings;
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

  if (!settings) {
    return (
      <div className="flex items-center justify-center rounded-lg py-32">
        <Loader className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const settingsHeaderText = 'Branding Preferences';

  const settingsHeaderSubtitle = team
    ? 'Here you can set branding preferences for your team.'
    : 'Here you can set branding preferences for your organisation. Teams will inherit these settings by default.';

  return (
    <div>
      <SettingsHeader title={settingsHeaderText} subtitle={settingsHeaderSubtitle} />

      <section>
        <BrandingPreferencesForm
          context="Organisation"
          hasAdvancedBranding
          settings={settings}
          onFormSubmit={onBrandingPreferencesFormSubmit}
        />

        {cssWarnings.length > 0 && (
          <Alert variant="warning" className="mt-6">
            <AlertTitle>CSS rules were dropped during sanitisation</AlertTitle>

            <AlertDescription>
              <ul className="list-disc pl-5">
                {cssWarnings.map((warning, index) => (
                  <li key={index}>
                    {warning.detail}
                    {warning.line !== undefined && (
                      <span className="text-muted-foreground"> (line {warning.line})</span>
                    )}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
      </section>
    </div>
  );
}
