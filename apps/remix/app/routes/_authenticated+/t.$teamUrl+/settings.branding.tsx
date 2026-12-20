import type { SanitizeBrandingCssWarning } from '@documenso/lib/utils/sanitize-branding-css';
import { trpc } from '@documenso/trpc/react';
import { Alert, AlertDescription, AlertTitle } from '@documenso/ui/primitives/alert';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { Loader } from 'lucide-react';
import { useState } from 'react';

import { BrandingPreferencesForm } from '~/components/forms/branding-preferences-form';
import type { TBrandingPreferencesFormSchema } from '~/components/forms/branding-preferences-form';
import { SettingsHeader } from '~/components/general/settings-header';
import { useCurrentTeam } from '~/providers/team';

export default function TeamsSettingsPage() {
  const team = useCurrentTeam();

  const { toast } = useToast();

  const [cssWarnings, setCssWarnings] = useState<Array<SanitizeBrandingCssWarning>>([]);

  const {
    data: teamWithSettings,
    isLoading: isLoadingTeam,
    refetch: refetchTeam,
  } = trpc.team.get.useQuery({
    teamReference: team.id,
  });

  const { mutateAsync: updateTeamSettings } = trpc.team.settings.update.useMutation();
  const { mutateAsync: updateTeamBrandingLogo } = trpc.team.settings.updateBrandingLogo.useMutation();

  const onBrandingPreferencesFormSubmit = async (data: TBrandingPreferencesFormSchema) => {
    try {
      const { brandingEnabled, brandingLogo, brandingUrl, brandingCompanyDetails, brandingColors, brandingCss } = data;

      // Upload (or clear) the logo through the dedicated, server-validated route.
      if (brandingLogo instanceof File || brandingLogo === null) {
        const formData = new FormData();

        formData.append('payload', JSON.stringify({ teamId: team.id }));

        if (brandingLogo instanceof File) {
          formData.append('brandingLogo', brandingLogo);
        }

        await updateTeamBrandingLogo(formData);
      }

      const result = await updateTeamSettings({
        teamId: team.id,
        data: {
          brandingEnabled,
          brandingUrl: brandingUrl || null,
          brandingCompanyDetails: brandingCompanyDetails || null,
          brandingColors,
          brandingCss,
        },
      });

      // Refetch so the form re-syncs with the sanitised CSS that was
      // actually persisted (sanitiser may have dropped rules).
      await refetchTeam();

      const warnings = result?.cssWarnings ?? [];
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

  if (isLoadingTeam || !teamWithSettings) {
    return (
      <div className="flex items-center justify-center rounded-lg py-32">
        <Loader className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div>
      <SettingsHeader title="Branding Preferences" subtitle="Here you can set preferences and defaults for branding." />

      <section>
        <BrandingPreferencesForm
          canInherit={true}
          hasAdvancedBranding
          context="Team"
          settings={teamWithSettings.teamSettings}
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
